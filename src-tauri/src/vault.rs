use std::collections::HashSet;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

use aes_gcm::aead::{Aead, KeyInit, Payload};
use aes_gcm::{Aes256Gcm, Nonce};
use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine;
use rand_core::{OsRng, RngCore};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};
use url::Url;
use uuid::Uuid;
use zeroize::{Zeroize, ZeroizeOnDrop, Zeroizing};

use crate::state::now_millis;

const VAULT_FILE_NAME: &str = "vault.enc";
const VAULT_VERSION: u8 = 1;
const KEY_BYTES: usize = 32;
const NONCE_BYTES: usize = 12;

#[cfg(windows)]
const KEYRING_SERVICE: &str = "com.diynosk.browser";
#[cfg(windows)]
const KEYRING_ACCOUNT: &str = "vault-master-key-v1";

/// 256-bit AES vault key held strictly in memory and zeroed on drop.
#[derive(Zeroize, ZeroizeOnDrop)]
struct VaultKey([u8; KEY_BYTES]);

/// Decrypted entry secrets. Automatically wiped from memory when dropped.
#[derive(Serialize, Deserialize, Zeroize, ZeroizeOnDrop)]
struct EncryptedSecret {
    username: String,
    password: String,
    #[serde(default)]
    notes: Option<String>,
}

/// On-disk encrypted entry record: unique 96-bit random nonce per entry,
/// zero usernames, passwords, or notes stored in plaintext.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct VaultEntryRecord {
    id: String,
    site_name: String,
    url: String,
    nonce_b64: String,
    ciphertext_b64: String,
    created_at: u64,
    updated_at: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct EncryptedVaultFile {
    version: u8,
    entries: Vec<VaultEntryRecord>,
}

impl Default for EncryptedVaultFile {
    fn default() -> Self {
        Self {
            version: VAULT_VERSION,
            entries: Vec::new(),
        }
    }
}

/// Non-secret metadata exposed to the trusted shell UI (`password` is NEVER included).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VaultEntryMetadata {
    pub id: String,
    pub site_name: String,
    pub url: String,
    pub username: String,
    pub has_notes: bool,
    pub created_at: u64,
    pub updated_at: u64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VaultEntryInput {
    pub id: Option<String>,
    pub site_name: String,
    pub url: String,
    pub username: String,
    pub password: String,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VaultStatus {
    pub available: bool,
    pub entry_count: usize,
    pub backend: String,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct VaultImportResult {
    pub added: usize,
    pub duplicates: usize,
    pub skipped: usize,
}

fn vault_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_local_data_dir()
        .map_err(|_| "Failed to resolve local data directory.".to_string())?;
    fs::create_dir_all(&dir)
        .map_err(|_| "Failed to create local data directory.".to_string())?;
    Ok(dir.join(VAULT_FILE_NAME))
}

fn load_vault_file(path: &Path) -> Result<EncryptedVaultFile, String> {
    if !path.exists() {
        return Ok(EncryptedVaultFile::default());
    }
    let raw = fs::read_to_string(path)
        .map_err(|_| "Unable to read encrypted vault file.".to_string())?;
    let parsed: EncryptedVaultFile = serde_json::from_str(&raw)
        .map_err(|_| "Encrypted vault file format is invalid.".to_string())?;
    if parsed.version != VAULT_VERSION {
        return Err("Unsupported vault file version.".to_string());
    }
    Ok(parsed)
}

/// Atomically writes `vault.enc` via temp file + `sync_all()` + rename.
fn save_vault_file_atomic(path: &Path, vault: &EncryptedVaultFile) -> Result<(), String> {
    let tmp_path = path.with_extension("enc.tmp");
    let serialized = serde_json::to_vec(vault)
        .map_err(|_| "Failed to serialize encrypted vault.".to_string())?;

    let mut open_opts = fs::OpenOptions::new();
    open_opts.write(true).create(true).truncate(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        open_opts.mode(0o600);
    }
    let mut file = open_opts
        .open(&tmp_path)
        .map_err(|_| "Failed to create temporary vault file.".to_string())?;

    if file.write_all(&serialized).is_err() || file.sync_all().is_err() {
        let _ = fs::remove_file(&tmp_path);
        return Err("Failed to write temporary vault file.".to_string());
    }
    drop(file);

    if fs::rename(&tmp_path, path).is_err() {
        let _ = fs::remove_file(&tmp_path);
        return Err("Failed to atomically replace vault file.".to_string());
    }
    Ok(())
}

/// Loads the single 256-bit random master key from Windows Credential Manager (DPAPI),
/// creating and persisting it once on first use. Never panics and never falls back to disk.
#[cfg(windows)]
fn load_or_create_keyring_key() -> Result<VaultKey, String> {
    let entry = keyring::Entry::new(KEYRING_SERVICE, KEYRING_ACCOUNT)
        .map_err(|_| "Windows Credential Manager is unavailable.".to_string())?;

    match entry.get_secret() {
        Ok(bytes) if bytes.len() == KEY_BYTES => {
            let mut key = [0u8; KEY_BYTES];
            key.copy_from_slice(&bytes);
            let mut wipe = bytes;
            wipe.zeroize();
            Ok(VaultKey(key))
        }
        Ok(mut other) => {
            other.zeroize();
            Err("Stored vault key length is invalid.".to_string())
        }
        Err(keyring::Error::NoEntry) => {
            let mut key = [0u8; KEY_BYTES];
            OsRng.fill_bytes(&mut key);
            if let Err(_) = entry.set_secret(&key) {
                key.zeroize();
                return Err("Failed to save vault key in Windows Credential Manager.".to_string());
            }
            Ok(VaultKey(key))
        }
        Err(_) => Err("Windows Credential Manager could not be accessed.".to_string()),
    }
}

#[cfg(not(windows))]
fn load_or_create_keyring_key() -> Result<VaultKey, String> {
    Err("OS credential store vault requires the Windows desktop build.".to_string())
}

fn entry_aad(id: &str, url: &str) -> Vec<u8> {
    format!("{id}|{url}").into_bytes()
}

fn normalize_vault_url(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return None;
    }
    let candidate = if trimmed.contains("://") {
        trimmed.to_string()
    } else {
        format!("https://{trimmed}")
    };
    let parsed = Url::parse(&candidate).ok()?;
    match parsed.scheme() {
        "http" | "https" => Some(parsed.to_string()),
        _ => None,
    }
}

fn host_from_url(raw: &str) -> String {
    normalize_vault_url(raw)
        .and_then(|u| Url::parse(&u).ok())
        .and_then(|u| u.host_str().map(|h| h.trim_start_matches("www.").to_ascii_lowercase()))
        .unwrap_or_default()
}

fn encrypt_record(
    key: &VaultKey,
    id: String,
    site_name: String,
    url: String,
    secret: &EncryptedSecret,
    created_at: u64,
    updated_at: u64,
) -> Result<VaultEntryRecord, String> {
    let cipher = Aes256Gcm::new_from_slice(&key.0)
        .map_err(|_| "Failed to initialize AES-256-GCM cipher.".to_string())?;
    let mut nonce_bytes = [0u8; NONCE_BYTES];
    OsRng.fill_bytes(&mut nonce_bytes);
    let nonce = Nonce::from_slice(&nonce_bytes);

    let plaintext = Zeroizing::new(
        serde_json::to_vec(secret).map_err(|_| "Failed to encode secret payload.".to_string())?,
    );
    let aad = entry_aad(&id, &url);
    let ciphertext = cipher
        .encrypt(
            nonce,
            Payload {
                msg: plaintext.as_slice(),
                aad: &aad,
            },
        )
        .map_err(|_| "Failed to encrypt login entry.".to_string())?;

    let nonce_b64 = BASE64.encode(nonce_bytes);
    nonce_bytes.zeroize();

    Ok(VaultEntryRecord {
        id,
        site_name,
        url,
        nonce_b64,
        ciphertext_b64: BASE64.encode(&ciphertext),
        created_at,
        updated_at,
    })
}

fn decrypt_record(key: &VaultKey, record: &VaultEntryRecord) -> Result<EncryptedSecret, String> {
    let cipher = Aes256Gcm::new_from_slice(&key.0)
        .map_err(|_| "Failed to initialize AES-256-GCM cipher.".to_string())?;
    let nonce_vec = BASE64
        .decode(&record.nonce_b64)
        .map_err(|_| "Corrupt entry nonce.".to_string())?;
    if nonce_vec.len() != NONCE_BYTES {
        return Err("Invalid entry nonce length.".to_string());
    }
    let ciphertext = BASE64
        .decode(&record.ciphertext_b64)
        .map_err(|_| "Corrupt entry ciphertext.".to_string())?;
    let aad = entry_aad(&record.id, &record.url);

    let plaintext = Zeroizing::new(
        cipher
            .decrypt(
                Nonce::from_slice(&nonce_vec),
                Payload {
                    msg: &ciphertext,
                    aad: &aad,
                },
            )
            .map_err(|_| "Failed to authenticate or decrypt login entry.".to_string())?,
    );

    serde_json::from_slice::<EncryptedSecret>(plaintext.as_slice())
        .map_err(|_| "Decrypted login payload is invalid.".to_string())
}

fn host_matches(active_url: &str, entry_url: &str) -> bool {
    let active_host = host_from_url(active_url);
    let entry_host = host_from_url(entry_url);
    if active_host.is_empty() || entry_host.is_empty() || active_host.starts_with("diynosk") {
        return false;
    }
    active_host == entry_host
        || active_host.ends_with(&format!(".{entry_host}"))
        || entry_host.ends_with(&format!(".{active_host}"))
}

fn parse_csv_rows(raw: &str) -> Vec<Vec<Zeroizing<String>>> {
    let input = raw.strip_prefix('\u{feff}').unwrap_or(raw);
    let mut rows: Vec<Vec<Zeroizing<String>>> = Vec::new();
    let mut row: Vec<Zeroizing<String>> = Vec::new();
    let mut field = Zeroizing::new(String::new());
    let mut in_quotes = false;
    let mut chars = input.chars().peekable();

    while let Some(ch) = chars.next() {
        if in_quotes {
            if ch == '"' {
                if chars.peek() == Some(&'"') {
                    chars.next();
                    field.push('"');
                } else {
                    in_quotes = false;
                }
            } else {
                field.push(ch);
            }
            continue;
        }
        match ch {
            '"' => in_quotes = true,
            ',' => {
                row.push(std::mem::replace(&mut field, Zeroizing::new(String::new())));
            }
            '\r' => {
                if chars.peek() == Some(&'\n') {
                    chars.next();
                }
                row.push(std::mem::replace(&mut field, Zeroizing::new(String::new())));
                if row.iter().any(|c| !c.trim().is_empty()) {
                    rows.push(std::mem::take(&mut row));
                } else {
                    row.clear();
                }
            }
            '\n' => {
                row.push(std::mem::replace(&mut field, Zeroizing::new(String::new())));
                if row.iter().any(|c| !c.trim().is_empty()) {
                    rows.push(std::mem::take(&mut row));
                } else {
                    row.clear();
                }
            }
            other => field.push(other),
        }
    }

    if !field.is_empty() || !row.is_empty() {
        row.push(field);
        if row.iter().any(|c| !c.trim().is_empty()) {
            rows.push(row);
        }
    }
    rows
}

fn import_csv_into_vault(
    vault: &mut EncryptedVaultFile,
    key: &VaultKey,
    raw_csv: &str,
) -> Result<VaultImportResult, String> {
    let rows = parse_csv_rows(raw_csv);
    if rows.len() < 2 {
        return Ok(VaultImportResult {
            added: 0,
            duplicates: 0,
            skipped: 0,
        });
    }

    let header: Vec<String> = rows[0].iter().map(|c| c.trim().to_ascii_lowercase()).collect();
    let idx_url = header.iter().position(|h| h == "url" || h == "origin" || h == "website");
    let idx_user = header.iter().position(|h| h == "username" || h == "login" || h == "email");
    let idx_pass = header.iter().position(|h| h == "password" || h == "pass");
    let idx_name = header.iter().position(|h| h == "name" || h == "title" || h == "site");
    let idx_note = header.iter().position(|h| h == "note" || h == "notes" || h == "comment");

    let (Some(idx_url), Some(idx_user), Some(idx_pass)) = (idx_url, idx_user, idx_pass) else {
        return Err("CSV must include url, username, and password columns.".to_string());
    };

    let mut seen: HashSet<String> = HashSet::new();
    for existing in &vault.entries {
        if let Ok(sec) = decrypt_record(key, existing) {
            seen.insert(format!(
                "{}::{}",
                host_from_url(&existing.url),
                sec.username.trim().to_ascii_lowercase()
            ));
        }
    }

    let now = now_millis();
    let mut added = 0usize;
    let mut duplicates = 0usize;
    let mut skipped = 0usize;

    for row in rows.iter().skip(1) {
        let Some(raw_url) = row.get(idx_url) else {
            skipped += 1;
            continue;
        };
        let Some(normalized_url) = normalize_vault_url(raw_url.as_str()) else {
            skipped += 1;
            continue;
        };
        let username = row
            .get(idx_user)
            .map(|s| s.trim().to_string())
            .unwrap_or_default();
        if username.is_empty() {
            skipped += 1;
            continue;
        }
        let mut password = row
            .get(idx_pass)
            .map(|s| s.as_str().to_string())
            .unwrap_or_default();

        if password.is_empty() {
            password.zeroize();
            skipped += 1;
            continue;
        }

        let dedup_key = format!("{}::{}", host_from_url(&normalized_url), username.to_ascii_lowercase());
        if !seen.insert(dedup_key) {
            password.zeroize();
            duplicates += 1;
            continue;
        }

        let site_name = idx_name
            .and_then(|i| row.get(i))
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| host_from_url(&normalized_url));
        let notes = idx_note
            .and_then(|i| row.get(i))
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());

        let secret = EncryptedSecret {
            username,
            password,
            notes,
        };
        let record = encrypt_record(
            key,
            format!("cred-{}", Uuid::new_v4().simple()),
            site_name,
            normalized_url,
            &secret,
            now,
            now,
        )?;
        vault.entries.insert(0, record);
        added += 1;
    }

    Ok(VaultImportResult {
        added,
        duplicates,
        skipped,
    })
}

pub fn get_vault_status(app: &AppHandle) -> VaultStatus {
    let backend = if cfg!(windows) {
        "Windows Credential Manager (DPAPI)"
    } else {
        "Unavailable on non-Windows platform"
    }
    .to_string();

    match load_or_create_keyring_key() {
        Ok(_) => {
            let entry_count = vault_path(app)
                .ok()
                .and_then(|p| load_vault_file(&p).ok())
                .map(|v| v.entries.len())
                .unwrap_or(0);
            VaultStatus {
                available: true,
                entry_count,
                backend,
                error: None,
            }
        }
        Err(err) => VaultStatus {
            available: false,
            entry_count: 0,
            backend,
            error: Some(err),
        },
    }
}

pub fn list_vault_metadata(
    app: &AppHandle,
    query: Option<String>,
    match_url: Option<String>,
) -> Result<Vec<VaultEntryMetadata>, String> {
    let key = load_or_create_keyring_key()?;
    let path = vault_path(app)?;
    let vault = load_vault_file(&path)?;
    let q = query.unwrap_or_default().trim().to_ascii_lowercase();
    let match_target = match_url.unwrap_or_default();

    let mut out = Vec::with_capacity(vault.entries.len());
    for rec in &vault.entries {
        if !match_target.is_empty() && !host_matches(&match_target, &rec.url) {
            continue;
        }
        let sec = decrypt_record(&key, rec)?;
        if !q.is_empty()
            && !rec.site_name.to_ascii_lowercase().contains(&q)
            && !rec.url.to_ascii_lowercase().contains(&q)
            && !sec.username.to_ascii_lowercase().contains(&q)
        {
            continue;
        }
        out.push(VaultEntryMetadata {
            id: rec.id.clone(),
            site_name: rec.site_name.clone(),
            url: rec.url.clone(),
            username: sec.username.clone(),
            has_notes: sec.notes.as_deref().map(|n| !n.is_empty()).unwrap_or(false),
            created_at: rec.created_at,
            updated_at: rec.updated_at,
        });
    }
    Ok(out)
}

pub fn save_vault_entry(
    app: &AppHandle,
    mut input: VaultEntryInput,
) -> Result<VaultEntryMetadata, String> {
    let normalized_url = normalize_vault_url(&input.url)
        .ok_or_else(|| "Enter a valid http:// or https:// website URL.".to_string())?;
    let username = input.username.trim().to_string();
    if username.is_empty() || input.password.is_empty() {
        input.password.zeroize();
        return Err("Username and password are required.".to_string());
    }
    let site_name = if input.site_name.trim().is_empty() {
        host_from_url(&normalized_url)
    } else {
        input.site_name.trim().to_string()
    };
    let notes = input
        .notes
        .take()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    let key = load_or_create_keyring_key()?;
    let path = vault_path(app)?;
    let mut vault = load_vault_file(&path)?;
    let now = now_millis();

    let (id, created_at) = if let Some(existing_id) = input.id.take().filter(|s| !s.is_empty()) {
        let created = vault
            .entries
            .iter()
            .find(|e| e.id == existing_id)
            .map(|e| e.created_at)
            .unwrap_or(now);
        vault.entries.retain(|e| e.id != existing_id);
        (existing_id, created)
    } else {
        (format!("cred-{}", Uuid::new_v4().simple()), now)
    };

    let has_notes = notes.is_some();
    let secret = EncryptedSecret {
        username: username.clone(),
        password: std::mem::take(&mut input.password),
        notes,
    };

    let record = encrypt_record(&key, id.clone(), site_name.clone(), normalized_url.clone(), &secret, created_at, now)?;
    vault.entries.insert(0, record);
    save_vault_file_atomic(&path, &vault)?;

    Ok(VaultEntryMetadata {
        id,
        site_name,
        url: normalized_url,
        username,
        has_notes,
        created_at,
        updated_at: now,
    })
}

pub fn delete_vault_entry(app: &AppHandle, id: &str) -> Result<bool, String> {
    let path = vault_path(app)?;
    let mut vault = load_vault_file(&path)?;
    let before = vault.entries.len();
    vault.entries.retain(|e| e.id != id);
    let removed = vault.entries.len() < before;
    if removed {
        save_vault_file_atomic(&path, &vault)?;
    }
    Ok(removed)
}

/// Explicitly reveals a single login password on user action only.
pub fn reveal_vault_password(app: &AppHandle, id: &str) -> Result<String, String> {
    let key = load_or_create_keyring_key()?;
    let path = vault_path(app)?;
    let vault = load_vault_file(&path)?;
    let record = vault
        .entries
        .iter()
        .find(|e| e.id == id)
        .ok_or_else(|| "Login entry not found.".to_string())?;
    let secret = decrypt_record(&key, record)?;
    Ok(secret.password.clone())
}

pub fn import_vault_csv(app: &AppHandle, raw_csv: String) -> Result<VaultImportResult, String> {
    let csv_buf = Zeroizing::new(raw_csv);
    let key = load_or_create_keyring_key()?;
    let path = vault_path(app)?;
    let mut vault = load_vault_file(&path)?;
    let result = import_csv_into_vault(&mut vault, &key, csv_buf.as_str())?;
    if result.added > 0 {
        save_vault_file_atomic(&path, &vault)?;
    }
    Ok(result)
}

pub fn wipe_vault(app: &AppHandle) -> Result<(), String> {
    let path = vault_path(app)?;
    if path.exists() {
        fs::remove_file(&path)
            .map_err(|_| "Failed to remove encrypted vault file.".to_string())?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn test_key() -> VaultKey {
        let mut bytes = [0u8; KEY_BYTES];
        OsRng.fill_bytes(&mut bytes);
        VaultKey(bytes)
    }

    #[test]
    fn encrypt_decrypt_round_trip_and_aad_binding() {
        let key = test_key();
        let secret = EncryptedSecret {
            username: "alice@example.org".into(),
            password: "CorrectHorse!Battery99".into(),
            notes: Some("recovery".into()),
        };

        let rec1 = encrypt_record(
            &key,
            "id-1".into(),
            "Example".into(),
            "https://example.org/login".into(),
            &secret,
            100,
            100,
        )
        .unwrap();
        let rec2 = encrypt_record(
            &key,
            "id-1".into(),
            "Example".into(),
            "https://example.org/login".into(),
            &secret,
            100,
            100,
        )
        .unwrap();

        // Unique 96-bit nonce per encryption
        assert_ne!(rec1.nonce_b64, rec2.nonce_b64);
        assert!(!rec1.ciphertext_b64.contains("CorrectHorse"));
        assert!(!rec1.ciphertext_b64.contains("alice@example.org"));

        let dec = decrypt_record(&key, &rec1).unwrap();
        assert_eq!(dec.username, "alice@example.org");
        assert_eq!(dec.password, "CorrectHorse!Battery99");

        // Tampering with AAD (id swap) must fail GCM authentication
        let mut swapped = rec1.clone();
        swapped.id = "id-2".into();
        assert!(decrypt_record(&key, &swapped).is_err());

        // Wrong key must fail GCM authentication
        let wrong_key = test_key();
        assert!(decrypt_record(&wrong_key, &rec1).is_err());
    }

    #[test]
    fn csv_import_validates_schemes_dedups_and_encrypts() {
        let key = test_key();
        let mut vault = EncryptedVaultFile::default();
        let csv = "\u{feff}name,url,username,password,note\r\n\
                   GitHub,https://github.com/login,octocat,\"p@ss,with\"\"quote\",work\r\n\
                   Evil,javascript:alert(1),bad,secret,drop\r\n\
                   GitHubDup,https://www.github.com/settings,octocat,other,dup\r\n\
                   MissingPw,https://example.org,alice,,skip\r\n";

        let res = import_csv_into_vault(&mut vault, &key, csv).unwrap();
        assert_eq!(
            res,
            VaultImportResult {
                added: 1,
                duplicates: 1,
                skipped: 2
            }
        );
        assert_eq!(vault.entries.len(), 1);
        let serialized = serde_json::to_string(&vault).unwrap();
        assert!(!serialized.contains("octocat"));
        assert!(!serialized.contains("with\"quote"));
    }

    #[test]
    fn atomic_write_replaces_vault_cleanly() {
        let dir = std::env::temp_dir().join(format!("diynosk-vault-test-{}", Uuid::new_v4().simple()));
        fs::create_dir_all(&dir).unwrap();
        let path = dir.join(VAULT_FILE_NAME);
        let vault = EncryptedVaultFile::default();
        save_vault_file_atomic(&path, &vault).unwrap();
        let loaded = load_vault_file(&path).unwrap();
        assert_eq!(loaded.version, VAULT_VERSION);
        assert!(!path.with_extension("enc.tmp").exists());
        let _ = fs::remove_dir_all(&dir);
    }
}
