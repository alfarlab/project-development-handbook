# Rust Backend Engineering Standard (DX-First)

> **Prinsip utama:** *Simple by default, explicit when necessary.*
>
> Standar ini mengutamakan Developer Experience tanpa mengorbankan correctness, keamanan, batas domain, dan maintainability. Tujuannya bukan menghasilkan kode sesedikit mungkin, melainkan kode yang paling mudah dipahami, diubah, diuji, dan dioperasikan.

## Tujuan

1. **Skalabilitas aman:** fitur dapat berkembang tanpa ledakan kompleksitas atau coupling yang tidak perlu.
2. **Readability tinggi:** developer dapat menemukan dan memahami perilaku suatu fitur dengan cepat (*Locality of Behavior*).
3. **Efisiensi implementasi:** hindari boilerplate dan abstraksi yang tidak memberikan nilai nyata.
4. **Production readiness:** correctness, keamanan, observability, dan operasional menjadi bagian dari desain sejak awal.

## Tingkat Kewajiban

- **MUST:** wajib dipenuhi. Pengecualian hanya diperbolehkan melalui proses pada Bagian 9.
- **SHOULD:** default yang kuat. Penyimpangan harus memiliki alasan teknis yang jelas.
- **MAY:** opsional, digunakan ketika memberikan manfaat nyata.

Aturan MUST dan SHOULD adalah keputusan default yang tegas. Jangan menambahkan disclaimer berulang pada setiap aturan; seluruh pengecualian dikelola melalui Bagian 9.

---

# 1. Coding Standard

## 1.1. Formatting dan Linting

Hal yang dapat diperiksa otomatis harus ditegakkan melalui CI, bukan diserahkan pada code review.

### Formatting

CI MUST menjalankan:

```bash
cargo fmt --all -- --check
```

### Linting

Untuk workspace, letakkan konfigurasi lint di root `Cargo.toml`:

```toml
[workspace.lints.rust]
unsafe_code = "forbid"

[workspace.lints.clippy]
unwrap_used = "deny"
expect_used = "deny"
panic = "deny"
todo = "deny"
dbg_macro = "deny"
print_stdout = "deny"
print_stderr = "deny"
```

Setiap crate anggota workspace MUST mengaktifkan lint workspace:

```toml
[lints]
workspace = true
```

Untuk single-crate project, konfigurasi yang sama dapat diletakkan di `Cargo.toml` package.

**Pengecualian yang diperbolehkan:**

- `expect()` MAY digunakan saat bootstrap untuk kondisi fatal yang tidak memungkinkan aplikasi berjalan, misalnya konfigurasi wajib tidak valid. Pesan harus menjelaskan konteks kegagalannya.
- `unwrap()` dan `expect()` MAY digunakan dalam test atau contoh kode yang memang menjamin kondisi tersebut.
- `panic!()` bukan mekanisme penanganan error normal pada request handler atau background job.
- `println!` dan `eprintln!` tidak boleh digunakan untuk logging production. Gunakan `tracing`.
- Pengecualian lint harus sesempit mungkin dan diberi alasan melalui `#[allow(...)]` lokal.

Jangan menonaktifkan lint secara global untuk menghindari perbaikan pada kode tertentu.

### CI lint command

Baseline CI:

```bash
cargo clippy --workspace --all-targets -- -D warnings
```

Jangan menggunakan `--all-features` sebagai baseline apabila terdapat feature yang saling eksklusif. Uji kombinasi feature yang memang didukung melalui job CI terpisah dan eksplisit.

## 1.2. Error Handling

Strategi error mengikuti tahap arsitektur. Jangan menerapkan kompleksitas workspace pada aplikasi yang masih berupa satu crate.

### Stage 1 — Single Crate

Gunakan satu `AppError` sebagai error aplikasi/HTTP yang menjadi boundary respons. Gunakan `thiserror` untuk mendefinisikan error dan implementasikan `IntoResponse` satu kali.

Contoh:

```rust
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
```

Mapping HTTP harus sesuai makna error:

| AppError | HTTP status |
|---|---:|
| `NotFound` | 404 |
| `BadRequest` | 400 |
| `Unauthorized` | 401 |
| `Forbidden` | 403 |
| `Conflict` | 409 |
| `Internal` | 500 |

Contoh implementasi Axum:

```rust
impl axum::response::IntoResponse for AppError {
    fn into_response(self) -> axum::response::Response {
        use axum::{Json, http::StatusCode, response::IntoResponse};

        let (status, message) = match self {
            Self::NotFound => (StatusCode::NOT_FOUND, "Resource not found".to_owned()),
            Self::BadRequest(message) => (StatusCode::BAD_REQUEST, message),
            Self::Unauthorized => (StatusCode::UNAUTHORIZED, "Unauthorized".to_owned()),
            Self::Forbidden => (StatusCode::FORBIDDEN, "Forbidden".to_owned()),
            Self::Conflict(message) => (StatusCode::CONFLICT, message),
            Self::Internal(error) => {
                tracing::error!(error = ?error, "unhandled application error");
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

Jangan mengirim detail internal `anyhow::Error`, database, filesystem, atau vendor kepada client.

### Stage 2 — Multi-Crate Workspace

Ketika domain telah dipisahkan menjadi crate, domain yang memiliki error bermakna SHOULD mendefinisikan error type sendiri menggunakan `thiserror`.

```rust
// crates/domains/users/src/error.rs
#[derive(Debug, thiserror::Error)]
pub enum UserError {
    #[error("user not found")]
    NotFound,

    #[error("email already exists")]
    EmailAlreadyExists,
}
```

Application/API layer memetakan error domain ke `AppError` atau respons HTTP:

```rust
impl From<UserError> for AppError {
    fn from(error: UserError) -> Self {
        match error {
            UserError::NotFound => Self::NotFound,
            UserError::EmailAlreadyExists => {
                Self::Conflict("Email already exists".to_owned())
            }
        }
    }
}
```

Aturan:

- Domain crate MUST NOT bergantung pada `app` atau framework HTTP hanya untuk menghasilkan error.
- Mapping domain error dilakukan di application/API boundary.
- Gunakan `From` jika mapping bersifat langsung dan tidak membutuhkan konteks tambahan.
- Gunakan `match` eksplisit ketika mapping membutuhkan konteks, metadata, atau keputusan yang tidak sekadar konversi.
- Jangan membuat error enum domain untuk setiap modul kecil jika error-nya tidak memberikan nilai semantik.
- `anyhow` cocok untuk propagation pada bootstrap, task, atau boundary internal yang tidak membutuhkan error type stabil. Jangan gunakan `anyhow::Error` sebagai error return publik pada fungsi domain atau sebagai field publik di struct domain/API—simpan pembungkusnya hanya di `AppError::Internal` pada application layer.

## 1.3. DTO dan Database Model

Gunakan satu struct untuk database row dan API response jika bentuk, sensitivitas, dan lifecycle keduanya benar-benar sama.

Contoh:

```rust
#[derive(Debug, sqlx::FromRow, serde::Serialize)]
pub struct User {
    pub id: uuid::Uuid,
    pub name: String,
    pub email: String,
}
```

Pisahkan database model, domain model, request DTO, atau response DTO ketika terdapat alasan nyata:

- Kolom internal atau sensitif.
- API contract berbeda dari skema database.
- API membutuhkan computed, aggregated, atau nested field.
- Perlu versioning API yang independen dari perubahan database.
- Validasi atau lifecycle domain tidak sama dengan representasi persistence.

Jangan menganggap database schema sebagai API contract secara otomatis. Untuk data sensitif, pilihan utama adalah tidak mengambil atau tidak memasukkan field tersebut ke response model sejak awal.

## 1.4. Visibility dan Naming

- Semua item MUST private secara default.
- Gunakan `pub` hanya untuk API yang perlu diakses dari luar modul atau crate.
- Gunakan `pub(super)` untuk akses terbatas pada parent module.
- Hindari mengekspos detail implementasi melalui `pub` hanya demi mempermudah import.
- Nama tipe dan fungsi harus menjelaskan peran serta perilakunya; hindari singkatan yang tidak umum.

Gunakan Newtype Pattern untuk identifier yang mudah tertukar atau memiliki aturan domain:

```rust
pub struct UserId(pub uuid::Uuid);
pub struct OrderId(pub uuid::Uuid);
```

Buat field tuple private dan sediakan constructor/accessor jika validasi atau invariant perlu dijaga.

Setiap HTTP feature SHOULD menyediakan entry point yang jelas, misalnya:

```rust
pub fn router() -> Router<AppState>
```

Jangan memaksakan `router()` pada modul yang bukan HTTP feature atau tidak memiliki kebutuhan routing.

## 1.5. Abstraksi: Simple by Default

Jangan membuat trait, generic service, dependency injection layer, atau wrapper hanya untuk mengantisipasi kemungkinan kebutuhan masa depan.

Buat abstraksi ketika terdapat kebutuhan konkret untuk:

- Mengganti implementasi.
- Mengisolasi dependency eksternal.
- Menguji perilaku melalui boundary yang memang perlu disubstitusi.
- Menggunakan perilaku yang sama pada beberapa konteks dengan kontrak stabil.
- Menjaga batas domain atau mencegah coupling yang tidak diinginkan.

**Rule of 3 adalah heuristic, bukan syarat.** Dua implementasi yang membutuhkan substitusi dapat membenarkan trait. Sebaliknya, tiga potongan kode yang kebetulan mirip belum tentu membutuhkan abstraksi.

Pilih abstraksi paling kecil yang menyelesaikan masalah saat ini.

---

# 2. Rust Language dan Async Best Practices

## 2.1. Ownership, Borrowing, dan Clone

Prioritaskan ownership yang sederhana dan mudah dipahami. Jangan menjadikan `clone()` sebagai default tanpa pertimbangan.

- Gunakan `String` untuk data owned pada DTO, konfigurasi, dan data yang perlu hidup melampaui scope pemanggil.
- Gunakan `&str` atau slice untuk parameter fungsi lokal yang hanya perlu membaca data.
- Gunakan `Arc<T>` untuk shared ownership lintas task atau komponen.
- Hindari explicit lifetime pada handler async dan struct long-lived jika desain owned data lebih sederhana.
- Jangan melakukan clone berulang pada data besar atau di dalam hot loop tanpa alasan.
- Jangan melakukan optimasi borrowing yang membuat lifetime dan ownership jauh lebih sulit dipahami jika dampak performanya tidak relevan.

Biaya clone dinilai berdasarkan ukuran data, frekuensi, dan lokasi eksekusi. Backend I/O-bound bukan berarti semua clone selalu gratis.

## 2.2. Extractor Framework

Pindahkan concern HTTP yang berulang ke extractor atau middleware yang sesuai, misalnya:

- Authentication (`CurrentUser`).
- Request context atau correlation ID.
- Validasi dan parsing input.
- Pagination.
- Authorization yang dapat diekspresikan sebagai extractor.

Handler harus tetap memperlihatkan alur utama use case dengan jelas.

Authentication dan authorization adalah dua hal berbeda. Keberadaan `CurrentUser` tidak otomatis berarti user berhak mengakses resource tertentu. Pemeriksaan ownership, role, permission, dan tenant boundary tetap wajib dilakukan sesuai kebutuhan.

Jangan membuat custom extractor jika hanya membungkus satu operasi sederhana yang tidak berulang.

## 2.3. Macro dan Generic

- Hindari membuat `macro_rules!` atau procedural macro sendiri hanya untuk menghemat beberapa baris.
- Gunakan macro ecosystem yang mapan jika memberikan manfaat nyata.
- Hindari generic bounds yang terlalu kompleks ketika implementasi konkret lebih mudah dipahami.
- Gunakan generic dan trait ketika menghasilkan kontrak yang jelas atau mengurangi duplikasi bermakna.

Kode eksplisit yang sedikit lebih panjang lebih baik daripada abstraksi yang sulit ditelusuri.

## 2.4. Database Access dengan SQLx

Gunakan SQLx dan raw SQL sebagai default untuk aplikasi yang membutuhkan kontrol query dan akses SQL yang eksplisit.

- Utamakan `query!` / `query_as!` ketika compile-time query checking dapat digunakan.
- Gunakan bind parameter; jangan menggabungkan input user ke dalam string SQL.
- SELECT hanya kolom yang dibutuhkan.
- Hindari N+1 query.
- Gunakan transaction untuk operasi yang harus atomik.
- Jaga migration tetap versioned dan dapat direproduksi.
- Jangan menaruh business rule kompleks di dalam query hanya demi mengurangi jumlah baris kode.

Contoh:

```rust
let user = sqlx::query_as!(
    User,
    r#"
    SELECT id, name, email
    FROM users
    WHERE id = $1
    "#,
    user_id
)
.fetch_optional(&pool)
.await?;
```

Jika compile-time checking membutuhkan database atau offline metadata, dokumentasikan workflow yang digunakan dalam CI dan local development.

## 2.5. Transaction Boundary

Transaction harus mengikuti batas operasi bisnis yang membutuhkan atomicity, bukan otomatis mengikuti satu repository method.

- Mulai transaction pada use case/service yang mengetahui keseluruhan operasi.
- Teruskan transaction atau executor yang sesuai ke operasi database terkait.
- Commit hanya setelah seluruh langkah wajib berhasil.
- Biarkan rollback terjadi ketika operasi gagal.
- Jangan menahan transaction lebih lama dari yang diperlukan.
- Hindari network call eksternal di dalam transaction database kecuali ada alasan kuat dan timeout yang jelas.

Untuk integrasi eksternal yang tidak dapat dibuat atomik bersama database, pertimbangkan idempotency, outbox pattern, atau kompensasi sesuai kebutuhan sistem.

## 2.6. Async dan Blocking Work

- Jangan menjalankan pekerjaan CPU-bound berat langsung pada Tokio async worker.
- Gunakan `tokio::task::spawn_blocking` untuk pekerjaan blocking yang perlu dijalankan dari async context.
- Jangan menahan `std::sync::MutexGuard` melewati `.await`.
- Gunakan primitive sinkronisasi async hanya ketika lock memang perlu melintasi `.await`; jangan otomatis mengganti semua mutex dengan async mutex.
- Hindari blocking I/O pada async handler.
- Berikan batas concurrency untuk task mahal atau pekerjaan batch.

Hashing password, kompresi, image processing, dan pekerjaan CPU-heavy harus dievaluasi berdasarkan karakteristik workload. Gunakan parameter cost yang aman dan library yang sesuai.

## 2.7. Timeout, Retry, dan Idempotency

Semua operasi eksternal yang dapat menunggu MUST memiliki timeout eksplisit, termasuk HTTP client keluar dan operasi database yang berisiko menunggu lama. Request server dan background job juga harus memiliki batas waktu yang sesuai.

Retry hanya untuk operasi yang aman diulang. Gunakan bounded retry, backoff, dan jitter jika sesuai.

Operasi yang dapat dikirim ulang oleh client, webhook, atau queue SHOULD dirancang idempotent. Jangan melakukan retry otomatis pada operasi non-idempotent tanpa mekanisme perlindungan.

---

# 3. Security dan API Boundary

## 3.1. Input Validation

- Validasi input pada boundary aplikasi sebelum digunakan oleh business logic.
- Jangan mengandalkan validasi frontend.
- Bedakan parsing/format validation dari business rule validation.
- Batasi ukuran request body, upload, dan collection sesuai kebutuhan.
- Hindari memasukkan input mentah user ke SQL, shell command, path, atau template tanpa perlindungan yang tepat.

## 3.2. Authentication dan Authorization

- Authentication membuktikan identitas; authorization menentukan hak akses.
- Terapkan prinsip least privilege.
- Periksa ownership dan tenant boundary pada akses resource.
- Jangan mempercayai role atau identity dari input client yang tidak tervalidasi.
- UUID yang sulit ditebak bukan mekanisme authorization.

## 3.3. Secrets dan Sensitive Data

- Jangan commit secret, token, private key, atau credential ke repository.
- Validasi konfigurasi wajib saat startup.
- Jangan menulis password, access token, API key, atau data sensitif ke log.
- Simpan password menggunakan password hashing algorithm yang dirancang untuk password, dengan parameter cost yang sesuai.
- Jangan menggunakan hash cepat umum sebagai password hash.
- Terapkan redaction pada log dan error response.

## 3.4. API Response

- Jangan mengembalikan stack trace atau detail internal kepada client.
- Gunakan status HTTP yang sesuai.
- Jaga response contract konsisten, tetapi jangan membuat wrapper generik jika tidak memberikan manfaat.
- Pagination, sorting, dan filtering harus memiliki batas serta validasi.
- Tentukan kebijakan versioning ketika API contract perlu berkembang secara backward-compatible.

---

# 4. Observability dan Operasional

## 4.1. Logging dan Tracing

Gunakan `tracing` untuk structured logging dan instrumentation.

- Gunakan field terstruktur, bukan hanya string log panjang.
- Tambahkan correlation/request ID agar request dapat ditelusuri lintas komponen.
- Instrument operasi penting seperti request handler, database operation, dan background job.
- Skip field sensitif dan object besar pada instrument macro.
- Gunakan JSON logging pada production jika sesuai dengan log platform.

Contoh:

```rust
#[tracing::instrument(
    skip(pool),
    fields(user_id = %user_id)
)]
pub async fn get_user(
    pool: &sqlx::PgPool,
    user_id: uuid::Uuid,
) -> Result<User, UserError> {
    // ...
}
```

Jangan mencatat credential atau payload sensitif hanya demi mempermudah debugging.

## 4.2. Configuration

- Parse environment variable menjadi tipe yang jelas.
- Validasi konfigurasi wajib saat startup (*fail fast*).
- Hindari membaca environment variable berulang kali dari business logic.
- Bedakan konfigurasi wajib dan opsional.
- Jangan menyimpan secret dalam konfigurasi yang dapat dicetak secara tidak sengaja.

## 4.3. Graceful Shutdown

Aplikasi server SHOULD:

- Menangani SIGTERM dan SIGINT.
- Berhenti menerima request baru.
- Memberikan waktu untuk request aktif selesai sesuai shutdown deadline.
- Menghentikan background worker secara terkoordinasi.
- Menutup resource dan connection pool dengan bersih.

Graceful shutdown harus memiliki batas waktu agar proses tidak menggantung tanpa akhir.

## 4.4. Resource Limits

Tentukan batas yang relevan untuk:

- Database connection pool.
- HTTP connection pool.
- Request body dan upload.
- Concurrent request atau task mahal.
- Queue consumer concurrency.
- Request dan job execution time.

Nilai batas harus disesuaikan dengan workload dan kapasitas deployment, bukan disalin mentah dari contoh.

---

# 5. Testing Standard

Testing dipilih berdasarkan risiko dan perilaku yang perlu diverifikasi, bukan jumlah test demi angka coverage.

## 5.1. Unit Test

Gunakan unit test untuk logic yang dapat diuji secara lokal tanpa infrastruktur eksternal, seperti:

- Validasi dan business rule.
- Transformasi data.
- Perhitungan.
- State transition.
- Error mapping.

Jangan memaksakan unit test untuk setiap fungsi trivial yang tidak memiliki perilaku bermakna.

## 5.2. Integration Test

Gunakan integration test untuk memverifikasi interaksi dengan komponen nyata, terutama:

- SQL query dan migration.
- Transaction behavior.
- Authentication/authorization boundary.
- API contract dan HTTP status.
- Integrasi dengan storage atau message broker jika relevan.

Untuk fitur yang mengubah data atau memiliki business-critical flow, integration test SHOULD mencakup jalur sukses dan kegagalan penting.

## 5.3. Test Isolation

- Test tidak boleh bergantung pada urutan eksekusi.
- Hindari berbagi mutable state antar-test tanpa isolasi.
- Gunakan database test atau schema terisolasi.
- Pastikan test membersihkan resource yang dibuatnya.
- Mock hanya boundary eksternal yang memang perlu diisolasi; jangan mock semua hal hingga test hanya menguji mock.

## 5.4. CI Minimum

CI SHOULD menjalankan setidaknya:

```bash
cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
```

Untuk single-crate project, gunakan command tanpa `--workspace` jika diperlukan.

Jika integration test membutuhkan service eksternal, sediakan service tersebut melalui CI service/container atau workflow test khusus.

Jika project memiliki feature yang saling eksklusif, buat CI matrix untuk setiap kombinasi feature yang didukung. Jangan mengaktifkan semua feature sekaligus secara membabi buta.

---

# 6. Project Layout dan Evolusi Arsitektur

Struktur harus mengikuti kompleksitas nyata. Mulai dari bentuk paling sederhana yang masih menjaga batas tanggung jawab.

## 6.1. Stage 1 — Single Crate, Vertical Slice

Jangan gunakan Cargo Workspace atau memisahkan `service.rs` dan `repo.rs` sejak hari pertama jika belum ada kebutuhan.

Contoh:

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
        ├── schema.rs
        └── logic.rs
```

Aturan:

- Mulai setiap feature dengan satu file jika masih mudah dipahami.
- Pecah file berdasarkan tanggung jawab atau kebutuhan pengujian, bukan semata-mata jumlah baris.
- Sekitar 300 baris dapat menjadi sinyal untuk mengevaluasi pemecahan file, bukan batas wajib.
- `schema.rs`, `logic.rs`, `repo.rs`, dan file sejenis dibuat ketika pemisahan meningkatkan locality atau testability.
- Jangan membuat folder dan file kosong sebagai antisipasi abstrak untuk masa depan.
- Gunakan satu `AppError` untuk error aplikasi/HTTP pada tahap ini.

## 6.2. Stage 2 — Cargo Workspace

Pindah ke workspace ketika terdapat alasan konkret:

- Batas domain perlu ditegakkan oleh crate boundary.
- Beberapa binary membutuhkan library yang sama.
- Area ownership membutuhkan isolasi dependency.
- Dependency berat perlu dipisahkan agar tidak menjadi dependency semua domain.
- Build graph atau dependency compilation perlu dikelola lebih baik.

Jumlah fitur atau jumlah file saja bukan alasan wajib untuk berpindah ke workspace.

Contoh:

```text
backend/
├── Cargo.toml
├── rust-toolchain.toml
├── migrations/
├── crates/
│   ├── app/
│   │   ├── Cargo.toml
│   │   └── src/
│   │       ├── main.rs
│   │       └── worker.rs
│   ├── domains/
│   │   ├── users/
│   │   │   ├── Cargo.toml
│   │   │   └── src/
│   │   │       ├── lib.rs
│   │   │       ├── error.rs
│   │   │       ├── api.rs
│   │   │       ├── service.rs
│   │   │       └── repo.rs
│   │   └── billing/
│   │       └── ...
│   ├── integrations/
│   │   ├── stripe-client/
│   │   │   └── Cargo.toml
│   │   ├── s3-storage/
│   │   │   └── Cargo.toml
│   │   └── mailer/
│   │       └── Cargo.toml
│   └── shared/
│       ├── core/
│       │   └── Cargo.toml
│       ├── config/
│       │   └── Cargo.toml
│       ├── db/
│       │   └── Cargo.toml
│       └── auth/
│           └── Cargo.toml
└── tests/
    └── checkout_flow.rs
```

Setiap direktori di bawah `crates/shared/` adalah crate terpisah dan memiliki `Cargo.toml` sendiri. Jangan menjadikannya satu crate `shared` besar hanya karena semua komponennya digunakan lintas domain.

## 6.3. Dependency Direction

`app` adalah composition root: tempat dependency dirangkai dan implementasi dipilih.

```text
app ───────────────> domains
 │                      ▲
 │                      ┆ (opsional: impl port)
 └──────────────> integrations
                        │
domains ────────────────┤
integrations ───────────┴──> shared crates
```

Panah menunjukkan arah dependency. `integrations` bergantung pada `domains` **hanya secara opsional** ketika perlu mengimplementasikan port/trait yang dimiliki domain tersebut; client generik (seperti `s3-storage` atau `mailer`) umumnya tidak perlu bergantung pada domain sama sekali.

Aturan dependency:

- `app` MAY bergantung pada domain, integration, dan shared crates untuk melakukan wiring.
- `domains/*` MUST NOT bergantung pada `app` atau `integrations/*`.
- `domains/*` SHOULD NOT bergantung langsung pada detail vendor.
- `integrations/*` boleh bergantung pada shared crates, library vendor, dan domain crate yang port-nya diimplementasikan.
- Domain boleh mendefinisikan trait kecil yang benar-benar dibutuhkan untuk mengisolasi dependency eksternal. Integration mengimplementasikannya, lalu `app` menghubungkan keduanya.
- Jangan membuat crate `contracts` atau `interfaces` global sebagai default. Letakkan trait pada domain pemilik kebutuhan tersebut.
- Jangan membuat trait hanya demi mengikuti diagram. Jika tidak ada kebutuhan substitusi atau isolasi, gunakan dependency konkret yang sederhana.

Diagram ini menggambarkan arah dependency crate, bukan keharusan bahwa semua domain harus memakai trait atau adapter.

## 6.4. Shared Crates

Hindari satu crate `shared` yang menampung semua helper dan dependency lintas aplikasi. Pecah shared berdasarkan tanggung jawab, dependency, dan kebutuhan consumer.

Contoh:

| Crate | Isi |
|---|---|
| `shared-core` | Primitive ringan yang benar-benar lintas domain: ID umum, tipe dasar, atau utility kecil tanpa dependency berat |
| `shared-config` | Parsing dan validasi konfigurasi bersama |
| `shared-db` | Database pool, setup SQLx, dan helper persistence yang memang dipakai beberapa consumer |
| `shared-auth` | Primitive atau mekanisme autentikasi bersama yang benar-benar digunakan lintas domain |

Aturan:

- Consumer hanya bergantung pada shared crate yang dibutuhkannya.
- `shared-core` MUST tetap ringan dan tidak menarik dependency database, HTTP client, atau vendor SDK.
- Jangan membuat shared crate sebelum ada consumer nyata.
- Jangan memindahkan business rule domain ke shared hanya karena dipakai lebih dari satu tempat.
- Hindari dependency antar-shared-crate yang membentuk rantai panjang atau siklus.
- Jika suatu capability hanya digunakan satu domain, simpan di domain tersebut.

Jumlah crate shared tidak harus persis empat. Mulai dari kebutuhan nyata, tetapi jangan menggabungkan komponen yang memiliki dependency profile dan lifecycle berbeda ke dalam satu crate besar.

---

# 7. Crate-Ready Sub-Domain

Untuk menjaga keseimbangan antara modularitas dan overhead Cargo, gunakan folder sub-domain di dalam crate domain tanpa `Cargo.toml` selama crate boundary belum diperlukan.

Contoh:

```text
crates/domains/billing/src/
├── lib.rs
├── invoice/
│   ├── mod.rs
│   └── pdf.rs
└── payment/
    ├── mod.rs
    └── webhook.rs
```

## 7.1. Encapsulation

- Gunakan private atau `pub(super)` untuk item internal.
- Hindari `pub(crate)` sebagai jalan pintas jika tujuannya menjaga batas sub-domain. `pub(crate)` membuka akses ke seluruh crate.
- Ekspos `pub` hanya untuk API yang dibutuhkan consumer di luar modul.
- Jangan mengakses detail internal sub-domain saudara jika ada operasi publik yang mewakili kebutuhan tersebut.

Contoh:

```rust
// Hindari mengakses detail internal:
use crate::payment::repo::insert_payment;

// Gunakan API sub-domain:
use crate::payment::create_payment;
```

## 7.2. Kedalaman Modul

Hindari nested module terlalu dalam tanpa alasan. Satu atau dua tingkat biasanya cukup. Kedalaman mengikuti konsep domain, bukan dipaksakan menjadi angka mutlak.

## 7.3. Kapan Diekstrak Menjadi Crate?

Ekstrak sub-domain menjadi crate tersendiri ketika:

1. Domain lain membutuhkan capability tersebut secara langsung dan crate boundary membantu menjaga kontrak.
2. Dependency eksternal yang berat hanya dibutuhkan sub-domain tersebut.
3. Batas ownership atau build membutuhkan isolasi.
4. Sub-domain memiliki API stabil dan lifecycle pengembangan yang cukup independen.
5. Build graph menunjukkan manfaat nyata dari pemisahan.

Jangan mengekstrak crate hanya karena folder terlihat besar atau memiliki banyak file.

---

# 8. Code Review Checklist

## Correctness dan Maintainability

- [ ] Alur utama handler atau use case mudah diikuti.
- [ ] Tidak ada abstraksi baru tanpa kebutuhan konkret.
- [ ] Visibility item dibatasi sesuai kebutuhan.
- [ ] Error dipetakan pada boundary yang tepat.
- [ ] Tidak ada coupling domain yang tidak diperlukan.
- [ ] DTO dan database model dipisahkan ketika kontraknya memang berbeda.

## Database dan Data Integrity

- [ ] Query menggunakan bind parameter.
- [ ] Tidak ada query `UPDATE`/`DELETE` langsung ke tabel milik domain lain tanpa kontrak yang disepakati.
- [ ] Operasi multi-langkah yang perlu atomicity menggunakan transaction.
- [ ] Tidak ada N+1 query yang tidak disengaja.
- [ ] Operasi yang dapat diulang memiliki perlindungan idempotency jika diperlukan.

## Security

- [ ] Input divalidasi di server.
- [ ] Authentication dan authorization diperiksa secara terpisah.
- [ ] Ownership dan tenant boundary diverifikasi.
- [ ] Secret dan data sensitif tidak masuk log atau response.
- [ ] Tidak ada SQL injection atau command/path injection.

## Async dan Operasional

- [ ] Tidak ada `unwrap()`/`expect()` pada jalur request production tanpa alasan yang sah.
- [ ] Tidak ada blocking work berat langsung pada async worker.
- [ ] Tidak ada `std::sync::MutexGuard` yang melewati `.await`.
- [ ] Timeout dan concurrency limit diterapkan pada operasi yang relevan.
- [ ] Graceful shutdown ditangani.
- [ ] Log memiliki konteks yang cukup tanpa membocorkan data sensitif.

## Testing dan CI

- [ ] Business rule penting memiliki unit test.
- [ ] Query, transaction, dan boundary penting memiliki integration test yang sesuai risiko.
- [ ] Test terisolasi dan tidak bergantung pada urutan.
- [ ] Formatting, linting, dan test lolos di CI.
- [ ] Feature matrix diuji secara eksplisit jika terdapat feature yang saling eksklusif.

---

# 9. Enforcement dan Pengecualian

Standar ini menetapkan default engineering decision. Pengecualian bukan alasan untuk mengabaikan correctness, security, atau data integrity.

Untuk menyimpang dari aturan MUST atau SHOULD:

1. Jelaskan konteks dan masalah yang hendak diselesaikan.
2. Jelaskan mengapa aturan default tidak cocok.
3. Pilih penyimpangan dengan scope sekecil mungkin.
4. Dokumentasikan keputusan jika dampaknya lintas modul, domain, crate, atau tim.
5. Evaluasi ulang jika konteks atau kebutuhan berubah.

Untuk pengecualian lint, gunakan `#[allow(...)]` pada item atau scope terkecil dan sertakan alasan. Jangan menurunkan level lint seluruh workspace hanya untuk satu kasus.

---

# Penutup

Backend Rust yang baik tidak harus memiliki banyak layer, trait, crate, atau generic abstraction.

Mulailah dengan implementasi konkret dan struktur yang dekat dengan perilaku fitur. Tambahkan boundary ketika boundary tersebut melindungi domain, mengurangi coupling, memungkinkan pengujian, atau menyelesaikan kebutuhan operasional yang nyata.

**Simple by default. Explicit when necessary. Safe by design.**