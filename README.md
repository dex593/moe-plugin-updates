# Moe Plugin Update Publisher

Project này dùng để tạo repo GitHub riêng chuyên publish plugin update cho Moe Downloader Mini.

Repo này **không build lại app `.exe`**. Nó chỉ làm 3 file update:

```text
moe-plugins-current.zip
moe-plugin-manifest.json
update-config.json
```

App release chỉ cần cấu hình `update-config.json` một lần để trỏ tới manifest URL ổn định. Sau đó mỗi lần Action chạy, user mở app và bấm **Cập nhật** là lấy plugin mới.

---

## 1. Cách dùng nhanh

Tạo một GitHub repo mới, ví dụ:

```text
<owner>/moe-plugin-updates
```

Copy toàn bộ thư mục `plugin-update-publisher/` này vào repo mới, commit và push.

Sau đó vào tab **Actions** của repo mới, chạy workflow:

```text
Publish Moe plugin update
```

Workflow sẽ:

1. Clone upstream HaruNeko từ `manga-download/haruneko`.
2. Overlay template build plugin của Moe Mini vào thư mục `mini/` tạm.
3. Chạy `npm install --ignore-scripts --package-lock=false --no-audit --no-fund`.
4. Build `mini/plugins/current`.
5. Zip plugin thành `moe-plugins-current.zip`.
6. Tạo `moe-plugin-manifest.json` có `zipUrl`, `sha256`, commit nguồn.
7. Tạo/cập nhật GitHub Release tag `plugin-latest`.
8. Upload/overwrite 3 file update.

---

## 2. URL cần cấu hình trong app release

Sau khi workflow chạy thành công, manifest URL sẽ là:

```text
https://github.com/<owner>/moe-plugin-updates/releases/download/plugin-latest/moe-plugin-manifest.json
```

Điền URL này vào file trong app release:

```text
resources/plugins/update-config.json
```

Ví dụ:

```json
{
  "manifestUrl": "https://github.com/<owner>/moe-plugin-updates/releases/download/plugin-latest/moe-plugin-manifest.json"
}
```

Từ đó về sau không cần đổi URL nữa. Action sẽ cập nhật asset dưới tag `plugin-latest`.

---

## 3. Chạy thủ công trên GitHub

Vào **Actions → Publish Moe plugin update → Run workflow**.

Input chính:

- `haruneko_ref`: branch/tag upstream HaruNeko. Mặc định `master`.
- `release_tag`: tag release để upload asset. Mặc định `plugin-latest`.

Nên dùng URL dạng tag cố định:

```text
/releases/download/plugin-latest/moe-plugin-manifest.json
```

thay vì `/releases/latest/download/...`, vì tag cố định dễ kiểm soát hơn.

---

## 4. Chạy tự động theo lịch

Workflow có schedule mặc định chạy mỗi ngày. Có thể sửa cron trong:

```text
.github/workflows/publish-plugin-update.yml
```

Nếu không muốn tự động, xóa block:

```yaml
schedule:
  - cron: '17 20 * * *'
```

---

## 5. Test local

Nếu muốn test local trong project này:

```powershell
cd plugin-update-publisher
node scripts/prepare-mini-build.mjs --repo workspace/haruneko --source-repo manga-download/haruneko --source-ref master
cd workspace/haruneko
npm install --ignore-scripts --package-lock=false --no-audit --no-fund
npm --prefix mini run build:plugins
cd ..\..
node scripts/package-plugin-update.mjs --plugin-root workspace/haruneko/mini/plugins/current --out-dir dist --base-url https://github.com/<owner>/moe-plugin-updates/releases/download/plugin-latest
```

Output:

```text
dist/moe-plugins-current.zip
dist/moe-plugin-manifest.json
dist/update-config.json
```

---

## 6. File manifest mẫu

```json
{
  "version": "2026-06-01-c6d7e8e0",
  "sourceCommit": "c6d7e8e0",
  "updatedAt": "2026-06-01T14:00:00.000Z",
  "zipUrl": "https://github.com/<owner>/moe-plugin-updates/releases/download/plugin-latest/moe-plugins-current.zip",
  "sha256": "..."
}
```

App sẽ tải manifest, tải zip, verify `sha256`, cài vào `userData/plugins/current`, rồi yêu cầu restart app.

---

## 7. Ghi chú quan trọng

- Project này clone upstream HaruNeko sạch mỗi lần chạy.
- Template `mini-template/` chỉ chứa phần tối thiểu để build plugin bundle cho Moe Mini.
- Nếu upstream HaruNeko thay đổi API làm build lỗi, sửa template hoặc patch trong `scripts/prepare-mini-build.mjs`.
- Workflow dùng `GITHUB_TOKEN` mặc định nên cần quyền `contents: write`, đã khai báo trong YAML.
