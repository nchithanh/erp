# Dolphin ERP | Đại Á Âu — agent context

Khi code **sản phẩm này**, chỉ lấy SoT trong folder này.

1. `context/README.md`
2. `context/product.md` → `scope.md` → `architecture.md` → `constraints.md` → `tools.md`
3. `documentations/` (overview, pages, changelog)

## Docs — cùng task

Đổi code, route, hành vi, hoặc yêu cầu → cập nhật `context/` và/hoặc `documentations/` (+ `changelog.md` nếu không trivial) **trong cùng task**.

## Repo

Folder này là repo riêng **https://github.com/nchithanh/erp** (vẫn gitignore khỏi repo marketing `eco`). Deploy GitHub Pages bằng `.github/workflows/deploy-pages.yml` — static export ra `out/`, domain Cloudflare trỏ về GitHub Pages nên build ở root (không `basePath`). Không viết sự thật app vào marketing `documentations/`.

## Không dùng làm spec

- Dolphin Edu / Ops / CRM / POS
- `.cursor/knowledge/` (marketing)
- Brief UI có công đoạn In/Ghép — **thứ tự xưởng theo khảo sát**: Thổi → Chia cuộn / Xếp → In (nếu có) → Cắt

## Vẫn áp dụng

Confirm-before-acting (`ok`), workspace-only, trả lời user bằng tiếng Việt. Giá / SLA / thông số máy thật → **TODO**, không bịa.
