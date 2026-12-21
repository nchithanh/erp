# Dolphin ERP | Đại Á Âu

FE hardcoded (không API) — demo vận hành nhà máy bao bì nhựa.

## Setup

```bash
cd products/saas/erp-daiaau
npm install
npm run dev
```

- Dev: http://localhost:3012
- Hash routes: `#/`, `#/don-hang/PO-1025`, `#/xuong`, …

## Build & deploy (GitHub Pages)

Repo: https://github.com/nchithanh/erp — workflow `.github/workflows/deploy-pages.yml` (push `main` / PR / thủ công).

- `GITHUB_PAGES=true npm run build` (hoặc `npm run build:pages`) xuất static site ra `out/` (`output: "export"`, `trailingSlash: true`, `images.unoptimized: true`).
- Workflow upload `out/` bằng `actions/upload-pages-artifact` rồi deploy bằng `actions/deploy-pages`; typecheck (`tsc --noEmit`) chạy trước khi build; PR chỉ build thử, không deploy.
- Domain trỏ về GitHub Pages qua Cloudflare → site ở **root** nên không set `basePath`. Nếu tạm dùng URL project Pages `https://nchithanh.github.io/erp/` thì đặt env `GITHUB_PAGES_BASE_PATH=/erp` khi build.
- Bật Pages: repo Settings → Pages → Source = **GitHub Actions**, sau đó thêm Custom domain (trỏ CNAME domain → `nchithanh.github.io` ở Cloudflare).

## Folder map

| Path | Role |
| --- | --- |
| `app/` | Next.js App Router |
| `components/` | Shell, bảng, form, màn hình |
| `lib/` | seed, nav, role, hash router |
| `context/` | Product SoT |
| `documentations/` | Hành vi FE demo |

Dữ liệu trên màn hình là **minh họa**. Thông số máy thật: TODO — chờ nhà máy cung cấp.

UI: khung trắng, sidebar lồng, KPI/card, bảng lọc/cột/xuất CSV. Xem `documentations/overview.md`.
