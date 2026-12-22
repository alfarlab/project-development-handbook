# Axum Vertical-Slice Modular Architecture

Organisasikan kode berdasarkan fitur, bukan berdasarkan jenis file global. Satu fitur memiliki alur request, use case, dan akses data yang dimilikinya. Mulai dari satu crate; tambahkan boundary hanya jika membantu memahami, menguji, atau mengisolasi fitur. Gunakan referensi **Project practices** untuk aturan backend umum dan **Language standards** untuk aturan Rust.

## Stage 1 — Single Crate

```text
src/
├── main.rs
├── config.rs
├── error.rs
├── state.rs
└── features/
    ├── mod.rs
    ├── auth/
    │   └── mod.rs
    ├── users/
    │   ├── mod.rs
    │   └── schema.rs
    └── billing/
        ├── mod.rs
        └── logic.rs
```

- `main.rs` merangkai konfigurasi, state, dan router. `state.rs` menampung dependency bersama yang dibutuhkan Axum; aturan bisnis tetap di fitur pemiliknya.
- Mulai fitur dengan satu file jika alurnya masih mudah diikuti. Buat `schema.rs`, `logic.rs`, atau `repo.rs` ketika pemisahan meningkatkan locality atau testability. Sekitar 300 baris adalah sinyal untuk meninjau, bukan batas wajib. Jangan buat file atau folder kosong untuk kebutuhan hipotetis.
- Fitur lain memakai API modul pemilik, bukan handler, query, atau repository internalnya. Jangan `UPDATE` atau `DELETE` tabel milik fitur lain tanpa kontrak yang disepakati.

## Axum boundaries

Setiap fitur HTTP SHOULD punya entry point seperti `pub fn router() -> Router<AppState>` untuk dikomposisi oleh aplikasi. Jangan buat router untuk modul non-HTTP. Gunakan extractor atau middleware untuk concern HTTP yang berulang, misalnya `CurrentUser`, request ID, parsing JSON, atau pagination. Pertahankan alur use case di handler; `CurrentUser` saja tidak menentukan hak akses ke resource.

Pada satu crate, definisikan satu `AppError` di `src/error.rs` dan implementasikan `IntoResponse` satu kali. Gunakan `thiserror` untuk error bertipe dan simpan detail kegagalan internal di sisi server:

```rust
use axum::{
    Json,
    http::StatusCode,
    response::{IntoResponse, Response},
};

#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("resource not found")]
    NotFound,
    #[error("bad request: {0}")]
    BadRequest(String),
    #[error("unauthorized")]
    Unauthorized,
    #[error("forbidden")]
    Forbidden,
    #[error("conflict: {0}")]
    Conflict(String),
    #[error("internal server error")]
    Internal(#[from] anyhow::Error),
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let (status, message) = match self {
            Self::NotFound => (StatusCode::NOT_FOUND, "Resource not found".to_owned()),
            Self::BadRequest(message) => (StatusCode::BAD_REQUEST, message),
            Self::Unauthorized => (StatusCode::UNAUTHORIZED, "Unauthorized".to_owned()),
            Self::Forbidden => (StatusCode::FORBIDDEN, "Forbidden".to_owned()),
            Self::Conflict(message) => (StatusCode::CONFLICT, message),
            Self::Internal(_) => {
                tracing::error!("unhandled application error");
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "Internal server error".to_owned(),
                )
            }
        };

        (status, Json(serde_json::json!({ "error": message }))).into_response()
    }
}
```

Isi `BadRequest` dan `Conflict` hanya dengan pesan yang aman untuk client. Tambahkan diagnosis internal melalui field terstruktur yang aman pada span terkait; jangan log error chain mentah dari database atau vendor. Setelah domain menjadi crate tersendiri, domain dengan error bermakna SHOULD mendefinisikan tipe error sendiri. Application/API layer yang mengonversi, misalnya `UserError::NotFound` menjadi `AppError::NotFound`; domain tidak mengimpor Axum atau `app` untuk menentukan status HTTP.

## SQLx dalam slice

Ikuti persistence stack yang sudah dipilih. Jika aplikasi membutuhkan akses SQL eksplisit, SQLx dan raw SQL cocok sebagai default. Simpan query di fitur atau domain pemilik data; pecah ke `repo.rs` hanya jika membantu. Untuk transaksi lintas operasi, use case pemilik operasi meneruskan transaction atau executor SQLx ke query terkait.

Utamakan `query!` atau `query_as!` jika compile-time checking tersedia. Dokumentasikan sumber schema untuk pemeriksaan lokal dan CI: database dengan migration yang sesuai atau offline metadata SQLx.

```rust
let user = sqlx::query_as!(
    User,
    "SELECT id, name, email FROM users WHERE id = $1",
    user_id,
)
.fetch_optional(&pool)
.await?;
```

## Stage 2 — Cargo Workspace

Pindah ke workspace jika crate boundary menyelesaikan kebutuhan nyata: isolasi domain atau dependency berat, library bersama untuk beberapa binary, atau kebutuhan ownership dan build graph. Jumlah fitur, file, atau baris bukan alasan untuk membuat crate baru.

```text
backend/
├── Cargo.toml
├── rust-toolchain.toml
├── migrations/
└── crates/
    ├── app/
    │   ├── Cargo.toml
    │   ├── src/
    │   │   ├── main.rs
    │   │   └── worker.rs
    │   └── tests/
    │       └── checkout_flow.rs
    ├── domains/
    │   ├── users/
    │   │   ├── Cargo.toml
    │   │   └── src/
    │   │       ├── lib.rs
    │   │       ├── error.rs
    │   │       ├── service.rs
    │   │       └── repo.rs
    │   └── billing/
    │       └── …
    ├── integrations/
    │   └── stripe-client/
    │       └── Cargo.toml
    └── shared/
        ├── core/
        │   └── Cargo.toml
        └── db/
            └── Cargo.toml
```

### Dependency direction

| Owner | Dependencies |
| --- | --- |
| `crates/app/` | Composition root; menghubungkan domain, integration, dan shared crate. Tempat wiring Axum dan mapping error HTTP. |
| `crates/domains/*` | Memiliki use case dan aturan bisnis. MAY memakai shared crate; MUST NOT bergantung pada `app` atau `integrations/*`. Hindari detail vendor langsung. |
| `crates/integrations/*` | Memiliki adapter vendor jika perlu dipisah. MAY bergantung pada shared crate atau pada domain yang port-nya diimplementasikan. Client generik tidak perlu mengimpor domain. |
| `crates/shared/*` | Fasilitas lintas crate, bukan tempat aturan bisnis. Jangan bergantung pada fitur atau domain. |

Domain pemilik kebutuhan mendefinisikan trait kecil hanya jika substitusi atau isolasi dibutuhkan. Integration mengimplementasikan trait itu dan `app` merangkainya. Jangan buat crate `contracts` global atau trait hanya demi mengikuti layout. Awasi dependency cycle.

### Shared crates

Buat shared crate hanya ketika ada consumer nyata, dan pisahkan berdasarkan kebutuhan dependency. Contoh: `shared-core` untuk primitif ringan lintas domain, `shared-db` untuk pool dan setup SQLx, `shared-config` atau `shared-auth` jika benar-benar dipakai lintas domain. `shared-core` MUST NOT menarik database, HTTP client, atau SDK vendor. Simpan capability dengan satu pemilik di domain tersebut; penggunaan ulang tidak memindahkan ownership aturan bisnis.

### Sub-domain siap diekstrak

Mulai dengan submodul, bukan `Cargo.toml` baru, misalnya `crates/domains/billing/src/invoice/` dan `crates/domains/billing/src/payment/`. Jaga detail internal tetap private atau `pub(super)`; modul saudara memakai operasi publik seperti `payment::create_payment`, bukan `payment::repo::insert_payment`. Satu atau dua tingkat biasanya cukup, tetapi ikuti konsep domain.

Ekstrak saat API cukup stabil dan boundary crate memberi manfaat konkret: consumer lintas domain, isolasi dependency berat, ownership independen, atau build graph yang lebih baik. Jangan ekstrak hanya karena folder bertambah besar.
