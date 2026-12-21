import type {
  Customer,
  Lot,
  Machine,
  Notice,
  Order,
  Product,
  QcRecord,
  SharedDocument,
  StageId,
  TaskItem,
  Tone,
  WorkOrder,
} from "./types";

// Ngày demo cố định dùng cho mặc định biểu mẫu & kiểm tra hạn (không phải ngày hệ thống thật).
export const DEMO_TODAY = "2026-12-21";

export const STAGE_LABEL: Record<StageId, string> = {
  thoi: "Thổi",
  "chia-cuon": "Chia cuộn / Xếp",
  in: "In",
  cat: "Cắt",
};

const customerSeed: Customer[] = [
  { id: "KH-01", name: "Công ty Minh Phát", group: "Bao bì thực phẩm", contact: "Chị Lan", phone: "0903 000 101", city: "TP.HCM" },
  { id: "KH-02", name: "Siêu thị An Bình", group: "Bán lẻ", contact: "Anh Khoa", phone: "0903 000 102", city: "Đồng Nai" },
  { id: "KH-03", name: "Nhựa Gia Dụng Việt", group: "Công nghiệp", contact: "Chị Hương", phone: "0903 000 103", city: "Bình Dương" },
  { id: "KH-04", name: "Nông sản Tây Nguyên", group: "Nông sản", contact: "Anh Dũng", phone: "0903 000 104", city: "Lâm Đồng" },
];

const extraCustomerNames = [
  "Bao bì Sông Bé",
  "Thực phẩm Cửu Long",
  "Nhựa Tân Uyên",
  "Hải sản Vũng Tàu",
  "Cà phê Buôn Ma",
  "Dược phẩm Nam Việt",
  "Bánh kẹo Đồng Tháp",
  "Nước giải khát miền Trung",
  "Gạo sạch Long An",
  "Hóa phẩm Bình Tân",
  "May mặc Thủ Đức",
  "Điện máy Cần Thơ",
  "Phân bón miền Đông",
  "Trà Bảo Lộc",
  "Thủy sản Phan Thiết",
  "Bao bì công nghiệp Biên Hòa",
];

export const customers: Customer[] = [
  ...customerSeed,
  ...extraCustomerNames.map((name, i) => ({
    id: `KH-${String(i + 5).padStart(2, "0")}`,
    name,
    group: ["Bao bì thực phẩm", "Bán lẻ", "Công nghiệp", "Nông sản"][i % 4],
    contact: i % 2 === 0 ? "Chị Mai" : "Anh Tuấn",
    phone: `0903 000 ${String(105 + i).padStart(3, "0")}`,
    city: ["TP.HCM", "Đồng Nai", "Bình Dương", "Long An"][i % 4],
  })),
];

const productSeed: Product[] = [
  { id: "MH-PE-01", name: "Túi PE in 1 màu", group: "Túi", material: "PE", size: "25 × 35 cm", thickness: "60 µm", color: "Trong", pack: "Kg", print: true, status: "Đang dùng" },
  { id: "MH-OPP-02", name: "Màng OPP đóng gói", group: "Màng", material: "OPP", size: "Khổ 40 cm", thickness: "25 µm", color: "Trong", pack: "Cuộn", print: false, status: "Đang dùng" },
  { id: "MH-HD-03", name: "Túi HD quai xách", group: "Túi", material: "HD", size: "30 × 50 cm", thickness: "50 µm", color: "Trắng sữa", pack: "Kg", print: true, status: "Đang dùng" },
  { id: "MH-PP-04", name: "Màng PP sample", group: "Màng", material: "PP", size: "Khổ 30 cm", thickness: "40 µm", color: "Trong", pack: "Cuộn", print: false, status: "Hàng mẫu" },
];

const THICKNESS_BY_MATERIAL: Record<string, string> = {
  PE: "60 µm",
  PP: "40 µm",
  OPP: "25 µm",
  HD: "50 µm",
};

export const products: Product[] = [
  ...productSeed,
  ...Array.from({ length: 12 }, (_, i) => {
    const material = ["PE", "PP", "OPP", "HD"][i % 4];
    const bag = i % 2 === 0;
    return {
      id: `MH-${material}-${String(i + 5).padStart(2, "0")}`,
      name: bag ? `Túi ${material} quy cách ${i + 5}` : `Màng ${material} khổ ${30 + i}`,
      group: bag ? "Túi" : "Màng",
      material,
      size: bag ? `${20 + i} × ${30 + i} cm` : `Khổ ${30 + i} cm`,
      thickness: THICKNESS_BY_MATERIAL[material],
      color: i % 3 === 0 ? "Trắng sữa" : "Trong",
      pack: bag ? "Kg" : "Cuộn",
      print: i % 3 !== 1,
      status: i === 11 ? "Hàng mẫu" : "Đang dùng",
    } satisfies Product;
  }),
];

// TODO (real data): đơn giá, định mức, hao hụt, hạn mức công nợ và thông số máy dưới đây là số liệu demo;
// thay bằng số liệu thật từ kế toán / nhà máy khi có. UI không hiển thị chữ TODO.
const UNIT_PRICE_BY_MATERIAL: Record<string, number> = { PE: 32000, PP: 38000, OPP: 45000, HD: 36000 };

export function productUnitPrice(productId: string) {
  const material = products.find((p) => p.id === productId)?.material ?? "PE";
  return UNIT_PRICE_BY_MATERIAL[material] ?? UNIT_PRICE_BY_MATERIAL.PE;
}

export function formatVnd(value: number) {
  return `${Math.round(value).toLocaleString("vi-VN")} đ`;
}

export function orderValue(po: string) {
  const order = orders.find((o) => o.id === po);
  if (!order) return 0;
  return order.qtyKg * productUnitPrice(order.productId);
}

export type MaterialSpec = { thickness: string; norm: string; waste: string; temp: string; speed: string; price: string };

export const MATERIAL_SPECS: Record<string, MaterialSpec> = {
  PE: { thickness: "60 µm", norm: "1,05 kg/kg", waste: "2,5%", temp: "185–195 °C", speed: "45 m/phút", price: "32.000 đ/kg" },
  PP: { thickness: "40 µm", norm: "1,04 kg/kg", waste: "2,0%", temp: "200–220 °C", speed: "50 m/phút", price: "38.000 đ/kg" },
  OPP: { thickness: "25 µm", norm: "1,03 kg/kg", waste: "1,5%", temp: "80–100 °C", speed: "60 m/phút", price: "45.000 đ/kg" },
  HD: { thickness: "50 µm", norm: "1,06 kg/kg", waste: "3,0%", temp: "190–205 °C", speed: "40 m/phút", price: "36.000 đ/kg" },
  INK: { thickness: "—", norm: "0,02 kg/kg", waste: "1,0%", temp: "—", speed: "—", price: "180.000 đ/kg" },
};

export function materialSpec(materialId: string): MaterialSpec {
  if (materialId === "NVL-INK") return MATERIAL_SPECS.INK;
  return MATERIAL_SPECS[materialId.replace(/^NVL-/, "")] ?? MATERIAL_SPECS.PE;
}

export const CUSTOMER_CREDIT: { limit: string; term: string }[] = [
  { limit: "150.000.000 đ", term: "30 ngày" },
  { limit: "120.000.000 đ", term: "30 ngày" },
  { limit: "200.000.000 đ", term: "45 ngày" },
  { limit: "100.000.000 đ", term: "15 ngày" },
];

export function customerCredit(customerId: string) {
  const index = Math.max(0, customers.findIndex((c) => c.id === customerId));
  return CUSTOMER_CREDIT[index % CUSTOMER_CREDIT.length];
}

const orderSeed: Order[] = [
  { id: "PO-1025", customerId: "KH-01", productId: "MH-PE-01", qtyKg: 1200, due: "2026-12-24", dueTone: "warning", status: "Đang sản xuất", statusTone: "info", stage: "In", sales: "Minh" },
  { id: "PO-1026", customerId: "KH-02", productId: "MH-OPP-02", qtyKg: 800, due: "2026-12-28", dueTone: "neutral", status: "Đang sản xuất", statusTone: "info", stage: "Thổi", sales: "Hà" },
  { id: "PO-1027", customerId: "KH-03", productId: "MH-HD-03", qtyKg: 1500, due: "2026-12-18", dueTone: "danger", status: "Trễ hạn", statusTone: "danger", stage: "QC", sales: "Minh" },
  { id: "PO-1028", customerId: "KH-04", productId: "MH-PP-04", qtyKg: 50, due: "2026-12-30", dueTone: "neutral", status: "Chờ duyệt mẫu", statusTone: "warning", stage: "Thiết kế", sales: "Hà" },
  { id: "PO-1029", customerId: "KH-01", productId: "MH-PE-01", qtyKg: 600, due: "2026-12-12", dueTone: "success", status: "Đã giao", statusTone: "success", stage: "Giao hàng", sales: "Minh" },
];

const extraOrderMeta: { status: string; statusTone: Tone; stage: string; dueTone: Tone; due: string }[] = [
  { status: "Đang sản xuất", statusTone: "info", stage: "Thổi", dueTone: "neutral", due: "2026-12-29" },
  { status: "Đang sản xuất", statusTone: "info", stage: "Chia cuộn / Xếp", dueTone: "warning", due: "2026-12-23" },
  { status: "Đang sản xuất", statusTone: "info", stage: "Cắt", dueTone: "neutral", due: "2026-12-31" },
  { status: "Chờ duyệt mẫu", statusTone: "warning", stage: "Thiết kế", dueTone: "neutral", due: "2027-01-04" },
  { status: "Đã giao", statusTone: "success", stage: "Giao hàng", dueTone: "success", due: "2026-12-10" },
  { status: "Trễ hạn", statusTone: "danger", stage: "In", dueTone: "danger", due: "2026-12-16" },
];

export const orders: Order[] = [
  ...orderSeed,
  ...Array.from({ length: 55 }, (_, i) => {
    const meta = extraOrderMeta[i % extraOrderMeta.length];
    const product = products[(i + 1) % products.length];
    const customer = customers[i % customers.length];
    return {
      id: `PO-${1030 + i}`,
      customerId: customer.id,
      productId: product.id,
      qtyKg: 200 + (i % 9) * 80,
      due: meta.due,
      dueTone: meta.dueTone,
      status: meta.status,
      statusTone: meta.statusTone,
      stage: meta.stage,
      sales: i % 2 === 0 ? "Minh" : "Hà",
    } satisfies Order;
  }),
];

export const machines: Machine[] = [
  { id: "MAY-THOI-01", name: "Máy thổi số 01", stage: "thoi", status: "Sẵn sàng" },
  { id: "MAY-THOI-02", name: "Máy thổi số 02", stage: "thoi", status: "Đang chạy" },
  { id: "MAY-CC-01", name: "Máy chia cuộn 01", stage: "chia-cuon", status: "Đang chạy" },
  { id: "MAY-IN-01", name: "Máy in 01", stage: "in", status: "Đang chạy" },
  { id: "MAY-CAT-01", name: "Máy cắt 01", stage: "cat", status: "Chờ lệnh" },
];

// TODO (real data): OEE theo máy là số demo; thay bằng số đo vận hành thực tế của nhà máy.
export const MACHINE_OEE: Record<string, number> = {
  "MAY-THOI-01": 88,
  "MAY-THOI-02": 85,
  "MAY-CC-01": 78,
  "MAY-IN-01": 82,
  "MAY-CAT-01": 91,
};

// TODO (real data): sản lượng kế hoạch / thực tế theo tháng là số demo; thay bằng báo cáo sản xuất thực tế.
const MONTH_LABELS = Array.from({ length: 12 }, (_, i) => `T${i + 1}`);

function monthlyPlanActual(plan: number[], actual: number[]) {
  return MONTH_LABELS.map((month, i) => ({ month, plan: plan[i], actual: actual[i] }));
}

export const PRODUCTION_PLAN_ACTUAL: Record<string, { month: string; plan: number; actual: number }[]> = {
  "2026": monthlyPlanActual(
    [18500, 17200, 19800, 20400, 19000, 21500, 20800, 22000, 21200, 22600, 21900, 23200],
    [17800, 18100, 19200, 21000, 19600, 20900, 21400, 22300, 20500, 23100, 22100, 16800],
  ),
  "2025": monthlyPlanActual(
    [16200, 15800, 17500, 18100, 17600, 19200, 18800, 19600, 19100, 20300, 19800, 20800],
    [15900, 16400, 17100, 18400, 18000, 18900, 19300, 19800, 18700, 20600, 20100, 20400],
  ),
  "2024": monthlyPlanActual(
    [14000, 13500, 15200, 15800, 15400, 16800, 16400, 17200, 16900, 17800, 17400, 18200],
    [13700, 14100, 14900, 16100, 15800, 16500, 16800, 17000, 17200, 17600, 17700, 17900],
  ),
};

export const PRODUCTION_YEARS = ["2026", "2025", "2024"];

const workOrderSeed: WorkOrder[] = [
  { id: "LSX-2026-00125", po: "PO-1025", productId: "MH-PE-01", stage: "in", machine: "MAY-IN-01", planKg: 1200, actualKg: 640, status: "Đang thực hiện", statusTone: "info", shift: "Ca 1" },
  { id: "LSX-2026-00126", po: "PO-1026", productId: "MH-OPP-02", stage: "thoi", machine: "MAY-THOI-02", planKg: 800, actualKg: 210, status: "Đang thực hiện", statusTone: "info", shift: "Ca 1" },
  { id: "LSX-2026-00120", po: "PO-1025", productId: "MH-PE-01", stage: "thoi", machine: "MAY-THOI-01", planKg: 1200, actualKg: 1210, status: "Hoàn thành", statusTone: "success", shift: "Ca 2" },
  { id: "LSX-2026-00122", po: "PO-1025", productId: "MH-PE-01", stage: "chia-cuon", machine: "MAY-CC-01", planKg: 1180, actualKg: 1175, status: "Hoàn thành", statusTone: "success", shift: "Ca 1" },
  { id: "LSX-2026-00118", po: "PO-1027", productId: "MH-HD-03", stage: "cat", machine: "MAY-CAT-01", planKg: 1500, actualKg: 1490, status: "Chờ QC", statusTone: "warning", shift: "Ca 2" },
  { id: "LSX-2026-00130", po: "PO-1026", productId: "MH-OPP-02", stage: "chia-cuon", machine: "MAY-CC-01", planKg: 800, actualKg: 0, status: "Chờ", statusTone: "neutral", shift: "—" },
];

const stageCycle: StageId[] = ["thoi", "chia-cuon", "in", "cat"];
const machineByStage: Record<StageId, string> = {
  thoi: "MAY-THOI-02",
  "chia-cuon": "MAY-CC-01",
  in: "MAY-IN-01",
  cat: "MAY-CAT-01",
};

export const workOrders: WorkOrder[] = [
  ...workOrderSeed,
  ...orders.slice(5).map((o, i) => {
    const stage = stageCycle[i % 4];
    const running = o.status === "Đang sản xuất" || o.status === "Trễ hạn";
    return {
      id: `LSX-2026-${String(140 + i).padStart(5, "0")}`,
      po: o.id,
      productId: o.productId,
      stage,
      machine: machineByStage[stage],
      planKg: o.qtyKg,
      actualKg: running ? Math.round(o.qtyKg * 0.35) : o.status === "Đã giao" ? o.qtyKg : 0,
      status: o.status === "Đã giao" ? "Hoàn thành" : running ? "Đang thực hiện" : "Chờ",
      statusTone: o.status === "Đã giao" ? "success" : running ? "info" : "neutral",
      shift: running ? (i % 2 === 0 ? "Ca 1" : "Ca 2") : "—",
    } satisfies WorkOrder;
  }),
];

const lotSeed: Lot[] = [
  { id: "LO-NVL-PE-88", sku: "NVL-PE", warehouse: "nvl", qty: 4200, unit: "kg", status: "Đạt nhập", statusTone: "success" },
  { id: "LO-NVL-PP-12", sku: "NVL-PP", warehouse: "nvl", qty: 380, unit: "kg", status: "Sắp hết", statusTone: "warning" },
  { id: "LO-BTP-1025-T", sku: "MH-PE-01", warehouse: "btp", qty: 1175, unit: "kg", status: "Chờ In", statusTone: "info" },
  { id: "LO-TP-1029", sku: "MH-PE-01", warehouse: "tp", qty: 600, unit: "kg", status: "Đã QC đạt", statusTone: "success" },
  { id: "LO-TP-1027", sku: "MH-HD-03", warehouse: "tp", qty: 1490, unit: "kg", status: "Chờ QC", statusTone: "warning" },
];

export const lots: Lot[] = [
  ...lotSeed,
  ...Array.from({ length: 28 }, (_, i) => {
    const warehouse = (["nvl", "btp", "tp"] as const)[i % 3];
    const sku = warehouse === "nvl" ? ["NVL-PE", "NVL-PP", "NVL-HD", "NVL-OPP"][i % 4] : products[i % products.length].id;
    return {
      id: `LO-${warehouse.toUpperCase()}-${String(100 + i)}`,
      sku,
      warehouse,
      qty: 180 + i * 35,
      unit: "kg",
      status: warehouse === "nvl" ? "Đạt nhập" : warehouse === "btp" ? "Chờ công đoạn sau" : "Đã QC đạt",
      statusTone: warehouse === "btp" ? "info" : "success",
    } satisfies Lot;
  }),
];

const qcSeed: QcRecord[] = [
  { id: "QC-501", po: "PO-1027", lot: "LO-TP-1027", stage: "Thành phẩm", result: "Không đạt", resultTone: "danger", inspector: "QC Hoa" },
  { id: "QC-498", po: "PO-1025", lot: "LO-BTP-1025-T", stage: "Chia cuộn / Xếp", result: "Đạt", resultTone: "success", inspector: "QC Hoa" },
  { id: "QC-490", po: "PO-1026", lot: "LO-NVL-PE-88", stage: "NVL đầu vào", result: "Đạt", resultTone: "success", inspector: "QC Nam" },
  { id: "QC-505", po: "PO-1026", lot: "—", stage: "Thổi (đầu cuộn)", result: "Chờ kiểm", resultTone: "warning", inspector: "—" },
];

export const qcRecords: QcRecord[] = [
  ...qcSeed,
  ...orders.slice(5, 29).map((o, i) => ({
    id: `QC-${510 + i}`,
    po: o.id,
    lot: lots[(i + 5) % lots.length].id,
    stage: ["NVL đầu vào", "Thổi (đầu cuộn)", "Chia cuộn / Xếp", "Thành phẩm"][i % 4],
    result: i % 7 === 0 ? "Chờ kiểm" : "Đạt",
    resultTone: (i % 7 === 0 ? "warning" : "success") as Tone,
    inspector: i % 7 === 0 ? "—" : i % 2 === 0 ? "QC Hoa" : "QC Nam",
  })),
];

export const notices: Notice[] = [
  { id: "TB-01", title: "PO-1027 quá hạn giao — QC không đạt túi HD", dept: "QC / Kinh doanh", tone: "danger", time: "08:10" },
  { id: "TB-02", title: "PO-1025 sắp đến hạn 24/12 — công đoạn In đang chạy", dept: "Kế hoạch", tone: "warning", time: "08:22" },
  { id: "TB-03", title: "LSX-2026-00122 hoàn thành — In nhận việc", dept: "Sản xuất", tone: "info", time: "07:55" },
  { id: "TB-04", title: "NVL-PP tồn thấp hơn định mức minh họa", dept: "Kho", tone: "warning", time: "Hôm qua" },
];

export const tasks: TaskItem[] = [
  { id: "CV-01", title: "Duyệt xử lý hàng lỗi PO-1027", owner: "CEO", due: "Hôm nay", tone: "danger", href: "#/qc/xu-ly" },
  { id: "CV-02", title: "Xác nhận mẫu PO-1028 với khách", owner: "Thiết kế", due: "Hôm nay", tone: "warning", href: "#/thiet-ke/TK-028" },
  { id: "CV-03", title: "Báo cáo sản lượng LSX-2026-00126", owner: "Xưởng Thổi", due: "Ca 1", tone: "info", href: "#/xuong" },
  { id: "CV-04", title: "Nhập kho TP sau QC PO-1025", owner: "Kho", due: "Khi In xong", tone: "neutral", href: "#/kho/tp" },
];

const DESIGN_FLOW: { status: string; tone: Tone }[] = [
  { status: "Tiếp nhận", tone: "neutral" },
  { status: "Đang thực hiện", tone: "info" },
  { status: "Chờ khách hàng duyệt", tone: "warning" },
  { status: "Đã duyệt", tone: "success" },
  { status: "Cần chỉnh sửa", tone: "danger" },
];

export const designs = [
  { id: "TK-025", po: "PO-1025", productId: "MH-PE-01", status: "Đã duyệt", tone: "success" as Tone, version: "v3" },
  { id: "TK-027", po: "PO-1027", productId: "MH-HD-03", status: "Đã duyệt", tone: "success" as Tone, version: "v2" },
  { id: "TK-028", po: "PO-1028", productId: "MH-PP-04", status: "Chờ khách hàng duyệt", tone: "warning" as Tone, version: "v1" },
  ...orders.slice(5, 20).map((o, i) => {
    const flow = DESIGN_FLOW[(i + 1) % DESIGN_FLOW.length];
    const waiting = o.stage === "Thiết kế";
    return {
      id: `TK-${30 + i}`,
      po: o.id,
      productId: o.productId,
      status: waiting ? "Chờ khách hàng duyệt" : flow.status,
      tone: waiting ? ("warning" as Tone) : flow.tone,
      version: `v${(i % 3) + 1}`,
    };
  }),
];

export const dataEntries = [
  { id: "NL-025", po: "PO-1025", productId: "MH-PE-01", status: "Đủ thông tin", tone: "success" as Tone },
  { id: "NL-026", po: "PO-1026", productId: "MH-OPP-02", status: "Đủ thông tin", tone: "success" as Tone },
  { id: "NL-028", po: "PO-1028", productId: "MH-PP-04", status: "Chờ thiết kế duyệt", tone: "warning" as Tone },
  ...orders.slice(5, 20).map((o, i) => ({
    id: `NL-${30 + i}`,
    po: o.id,
    productId: o.productId,
    status: o.stage === "Thiết kế" ? "Chờ thiết kế duyệt" : "Đủ thông tin",
    tone: (o.stage === "Thiết kế" ? "warning" : "success") as Tone,
  })),
];

export const purchases = [
  { id: "PR-331", type: "Theo PO", po: "PO-1026", sku: "NVL-OPP", qty: "900 kg", status: "Chờ duyệt", tone: "warning" as Tone },
  { id: "POM-118", type: "Dự trữ", po: "—", sku: "NVL-PE", qty: "5.000 kg", status: "Đã đặt NCC", tone: "info" as Tone },
  { id: "PR-328", type: "Theo PO", po: "PO-1027", sku: "NVL-HD", qty: "1.600 kg", status: "Đã nhập", tone: "success" as Tone },
  ...Array.from({ length: 14 }, (_, i) => ({
    id: `PR-${340 + i}`,
    type: i % 3 === 0 ? "Dự trữ" : "Theo PO",
    po: i % 3 === 0 ? "—" : orders[(i + 5) % orders.length].id,
    sku: ["NVL-PE", "NVL-PP", "NVL-HD", "NVL-OPP"][i % 4],
    qty: `${400 + i * 50} kg`,
    status: ["Chờ duyệt", "Đã đặt NCC", "Đã nhập"][i % 3],
    tone: (["warning", "info", "success"] as Tone[])[i % 3],
  })),
];

export const suppliers = [
  { id: "NCC-01", name: "Hạt nhựa Tân Á", item: "PE, HD, PP", status: "Đang giao dịch" },
  { id: "NCC-02", name: "Trục in Bình Minh", item: "Trục in", status: "Đang giao dịch" },
  { id: "NCC-03", name: "Màng OPP Phú Thái", item: "OPP", status: "Tạm ngưng" },
];

export const materials = [
  { id: "NVL-PE", name: "Hạt PE", group: "Hạt nhựa", unit: "kg", reserved: 320, minStock: 2000 },
  { id: "NVL-PP", name: "Hạt PP", group: "Hạt nhựa", unit: "kg", reserved: 60, minStock: 500 },
  { id: "NVL-OPP", name: "Màng OPP nền", group: "Màng", unit: "kg", reserved: 140, minStock: 400 },
  { id: "NVL-HD", name: "Hạt HD", group: "Hạt nhựa", unit: "kg", reserved: 180, minStock: 800 },
  { id: "NVL-INK", name: "Mực in", group: "Vật tư", unit: "kg", reserved: 12, minStock: 50 },
];

export const warehouseMoves = [
  { id: "PN-901", type: "Nhập NVL", sku: "NVL-PE", lot: "LO-NVL-PE-88", qty: "2.000 kg", status: "Hoàn thành" },
  { id: "PX-774", type: "Xuất SX", sku: "NVL-PE", lot: "LO-NVL-PE-88", qty: "1.220 kg", status: "Hoàn thành" },
  { id: "PC-220", type: "Chuyển BTP → In", sku: "MH-PE-01", lot: "LO-BTP-1025-T", qty: "640 kg", status: "Đang xử lý" },
  { id: "PN-910", type: "Nhập TP", sku: "MH-HD-03", lot: "LO-TP-1027", qty: "1.490 kg", status: "Chờ QC" },
  ...Array.from({ length: 16 }, (_, i) => ({
    id: `PK-${920 + i}`,
    type: ["Nhập NVL", "Xuất SX", "Chuyển BTP", "Nhập TP"][i % 4],
    sku: lots[(i + 3) % lots.length].sku,
    lot: lots[(i + 3) % lots.length].id,
    qty: `${120 + i * 20} kg`,
    status: i % 4 === 0 ? "Đang xử lý" : "Hoàn thành",
  })),
];

export const defects = [
  { id: "LOI-19", po: "PO-1027", stage: "Cắt", desc: "Lệch mép / kích thước", qty: "38 kg", status: "Chờ xử lý", tone: "danger" as Tone },
  { id: "LOI-17", po: "PO-1025", stage: "In", desc: "Lệch màu nhẹ", qty: "6 kg", status: "Theo dõi", tone: "warning" as Tone },
];

export const quotes = [
  { id: "BG-441", customerId: "KH-04", productId: "MH-PP-04", status: "Đã chuyển PO mẫu", tone: "success" as Tone },
  { id: "BG-438", customerId: "KH-02", productId: "MH-OPP-02", status: "Chờ khách", tone: "warning" as Tone },
  ...Array.from({ length: 14 }, (_, i) => ({
    id: `BG-${450 + i}`,
    customerId: customers[i % customers.length].id,
    productId: products[i % products.length].id,
    status: i % 2 === 0 ? "Chờ khách" : "Đã chuyển PO",
    tone: (i % 2 === 0 ? "warning" : "success") as Tone,
  })),
];

export const debts = [
  { id: "CN-01", customerId: "KH-01", po: "PO-1029", amount: formatVnd(orderValue("PO-1029")), status: "Trong hạn", tone: "neutral" as Tone, feedback: "—" },
  { id: "CN-02", customerId: "KH-03", po: "PO-1027", amount: formatVnd(orderValue("PO-1027")), status: "Chưa giao — chưa xuất HĐ", tone: "warning" as Tone, feedback: "Khiếu nại kích thước" },
  ...orders
    .filter((o) => o.status === "Đã giao")
    .slice(0, 12)
    .map((o, i) => ({
      id: `CN-${10 + i}`,
      customerId: o.customerId,
      po: o.id,
      amount: formatVnd(orderValue(o.id)),
      status: "Trong hạn",
      tone: "neutral" as Tone,
      feedback: "—",
    })),
];

export const staff = [
  { id: "NS-01", name: "Nguyễn Văn Minh", dept: "Kinh doanh", role: "Nhân viên" },
  { id: "NS-02", name: "Trần Thị Hoa", dept: "QC", role: "Nhân viên" },
  { id: "NS-03", name: "Lê Văn Hùng", dept: "Xưởng Thổi", role: "Tổ trưởng" },
  { id: "NS-04", name: "Phạm Thu Hà", dept: "Kế hoạch", role: "Trưởng bộ phận" },
  ...Array.from({ length: 12 }, (_, i) => ({
    id: `NS-${String(i + 5).padStart(2, "0")}`,
    name: `Nhân sự demo ${i + 5}`,
    dept: ["Kinh doanh", "Kho", "Xưởng In", "QC", "Kế hoạch"][i % 5],
    role: i % 4 === 0 ? "Tổ trưởng" : "Nhân viên",
  })),
];

export const auditLogs = [
  { id: "NK-01", time: "21/12 08:22", user: "Hà", action: "Phát hành LSX-2026-00126", target: "PO-1026" },
  { id: "NK-02", time: "21/12 08:10", user: "Hoa", action: "Ghi QC không đạt", target: "PO-1027" },
  { id: "NK-03", time: "20/12 16:40", user: "Hùng", action: "Báo cáo sản lượng Thổi", target: "LSX-2026-00120" },
  ...Array.from({ length: 14 }, (_, i) => ({
    id: `NK-${10 + i}`,
    time: `20/12 ${String(9 + (i % 8)).padStart(2, "0")}:1${i % 6}`,
    user: ["Hà", "Hoa", "Hùng", "Minh"][i % 4],
    action: ["Cập nhật tiến độ", "Ghi QC đạt", "Báo cáo sản lượng", "Nhập kho"][i % 4],
    target: orders[(i + 5) % orders.length].id,
  })),
];

export const documents: SharedDocument[] = [
  {
    id: "TL-01",
    name: "Ảnh mẫu túi PE in 1 màu",
    group: "Hình ảnh mẫu",
    owner: "Thiết kế",
    updated: "20/12/2026",
    permission: "Nội bộ",
    size: "2,4 MB",
    status: "Đang dùng",
    statusTone: "success",
  },
  {
    id: "TL-02",
    name: "Thiết kế bao bì túi HD quai xách v2",
    group: "Thiết kế bao bì",
    owner: "Thiết kế",
    updated: "19/12/2026",
    permission: "Nội bộ · chia sẻ khách khi duyệt",
    size: "8,1 MB",
    status: "Đang dùng",
    statusTone: "success",
  },
  {
    id: "TL-03",
    name: "Video quy trình thổi màng (minh họa)",
    group: "Video",
    owner: "Xưởng",
    updated: "18/12/2026",
    permission: "Nội bộ",
    size: "24 MB",
    status: "Đang dùng",
    statusTone: "success",
  },
  {
    id: "TL-04",
    name: "Tài liệu giới thiệu năng lực nhà máy",
    group: "Tài liệu giới thiệu",
    owner: "Kinh doanh",
    updated: "15/12/2026",
    permission: "Chia sẻ khách",
    size: "3,6 MB",
    status: "Đang dùng",
    statusTone: "success",
  },
  {
    id: "TL-05",
    name: "Biểu mẫu kỹ thuật thông số sản phẩm",
    group: "Biểu mẫu kỹ thuật",
    owner: "Thiết kế",
    updated: "14/12/2026",
    permission: "Nội bộ",
    size: "1,1 MB",
    status: "Đang dùng",
    statusTone: "success",
  },
  {
    id: "TL-06",
    name: "Biểu mẫu thông số trục in",
    group: "Biểu mẫu kỹ thuật",
    owner: "Thiết kế",
    updated: "14/12/2026",
    permission: "Nội bộ",
    size: "0,9 MB",
    status: "Đang dùng",
    statusTone: "success",
  },
  {
    id: "TL-07",
    name: "Ảnh mẫu túi HD quai xách",
    group: "Hình ảnh mẫu",
    owner: "Thiết kế",
    updated: "12/12/2026",
    permission: "Nội bộ",
    size: "1,8 MB",
    status: "Đang dùng",
    statusTone: "success",
  },
  {
    id: "TL-08",
    name: "Hồ sơ chất lượng ISO 9001:2015 — bản scan",
    group: "Chứng chỉ / Hồ sơ chất lượng",
    owner: "Quản trị",
    updated: "10/12/2026",
    permission: "Nội bộ",
    size: "2,2 MB",
    status: "Đang dùng",
    statusTone: "success",
  },
  {
    id: "TL-09",
    name: "Video quy trình in ấn mẫu",
    group: "Video",
    owner: "Thiết kế",
    updated: "09/12/2026",
    permission: "Nội bộ",
    size: "18 MB",
    status: "Đang dùng",
    statusTone: "success",
  },
];

export function customerName(id: string) {
  return customers.find((c) => c.id === id)?.name ?? id;
}

export function productName(id: string) {
  return products.find((p) => p.id === id)?.name ?? id;
}

export function machineName(id: string) {
  return machines.find((m) => m.id === id)?.name ?? id;
}

export const workflowByPo: Record<string, { name: string; state: string; tone: Tone }[]> = {
  "PO-1025": [
    { name: "Kinh doanh", state: "Hoàn thành", tone: "success" },
    { name: "Thiết kế / duyệt mẫu", state: "Hoàn thành", tone: "success" },
    { name: "Nhập liệu", state: "Hoàn thành", tone: "success" },
    { name: "Kế hoạch", state: "Đã phát hành lệnh", tone: "success" },
    { name: "Thổi", state: "Hoàn thành", tone: "success" },
    { name: "Chia cuộn / Xếp", state: "Hoàn thành", tone: "success" },
    { name: "In", state: "Đang thực hiện", tone: "info" },
    { name: "Cắt", state: "Chưa bắt đầu", tone: "neutral" },
    { name: "QC & Kho thành phẩm", state: "Chờ xử lý", tone: "neutral" },
    { name: "Giao hàng", state: "Chưa bắt đầu", tone: "neutral" },
  ],
  "PO-1026": [
    { name: "Kinh doanh", state: "Hoàn thành", tone: "success" },
    { name: "Thiết kế / duyệt mẫu", state: "Không in — bỏ qua", tone: "neutral" },
    { name: "Nhập liệu", state: "Hoàn thành", tone: "success" },
    { name: "Kế hoạch", state: "Đã phát hành lệnh", tone: "success" },
    { name: "Thổi", state: "Đang thực hiện", tone: "info" },
    { name: "Chia cuộn / Xếp", state: "Chưa bắt đầu", tone: "neutral" },
    { name: "In", state: "Không áp dụng", tone: "neutral" },
    { name: "Cắt", state: "Chưa bắt đầu", tone: "neutral" },
    { name: "QC & Kho thành phẩm", state: "Chờ xử lý", tone: "neutral" },
    { name: "Giao hàng", state: "Chưa bắt đầu", tone: "neutral" },
  ],
  "PO-1027": [
    { name: "Kinh doanh", state: "Hoàn thành", tone: "success" },
    { name: "Thiết kế / duyệt mẫu", state: "Hoàn thành", tone: "success" },
    { name: "Nhập liệu", state: "Hoàn thành", tone: "success" },
    { name: "Kế hoạch", state: "Đã phát hành lệnh", tone: "success" },
    { name: "Thổi", state: "Hoàn thành", tone: "success" },
    { name: "Chia cuộn / Xếp", state: "Hoàn thành", tone: "success" },
    { name: "In", state: "Hoàn thành", tone: "success" },
    { name: "Cắt", state: "Hoàn thành", tone: "success" },
    { name: "QC & Kho thành phẩm", state: "Không đạt — cần xử lý", tone: "danger" },
    { name: "Giao hàng", state: "Trễ hạn", tone: "danger" },
  ],
  "PO-1028": [
    { name: "Kinh doanh", state: "Hoàn thành", tone: "success" },
    { name: "Thiết kế / duyệt mẫu", state: "Chờ khách duyệt", tone: "warning" },
    { name: "Nhập liệu", state: "Chưa bắt đầu", tone: "neutral" },
    { name: "Kế hoạch", state: "Chưa bắt đầu", tone: "neutral" },
    { name: "Thổi", state: "Chưa bắt đầu", tone: "neutral" },
    { name: "Chia cuộn / Xếp", state: "Chưa bắt đầu", tone: "neutral" },
    { name: "In", state: "Chưa bắt đầu", tone: "neutral" },
    { name: "Cắt", state: "Chưa bắt đầu", tone: "neutral" },
    { name: "QC & Kho thành phẩm", state: "Chưa bắt đầu", tone: "neutral" },
    { name: "Giao hàng", state: "Chưa bắt đầu", tone: "neutral" },
  ],
  "PO-1029": [
    { name: "Kinh doanh", state: "Hoàn thành", tone: "success" },
    { name: "Thiết kế / duyệt mẫu", state: "Hoàn thành", tone: "success" },
    { name: "Nhập liệu", state: "Hoàn thành", tone: "success" },
    { name: "Kế hoạch", state: "Hoàn thành", tone: "success" },
    { name: "Thổi", state: "Hoàn thành", tone: "success" },
    { name: "Chia cuộn / Xếp", state: "Hoàn thành", tone: "success" },
    { name: "In", state: "Hoàn thành", tone: "success" },
    { name: "Cắt", state: "Hoàn thành", tone: "success" },
    { name: "QC & Kho thành phẩm", state: "Hoàn thành", tone: "success" },
    { name: "Giao hàng", state: "Đã giao", tone: "success" },
  ],
};

export const machineParamPlaceholders = [
  { key: "Độ dày chuẩn", source: "Theo mặt hàng", value: "60 µm" },
  { key: "Nhiệt độ / thông số máy", source: "Theo máy + công đoạn", value: "185–195 °C" },
  { key: "Tốc độ", source: "Theo máy", value: "45 m/phút" },
];

export const STAGE_PERFORMANCE: Record<StageId, string> = {
  thoi: "Hao hụt 2,5% · 45 m/phút",
  "chia-cuon": "Hao hụt 1,8% · 60 m/phút",
  in: "Hao hụt 1,2% · 35 m/phút",
  cat: "Hao hụt 2,0% · 50 m/phút",
};

export const supplierDeliveries = [
  { id: "GDN-201", supplierId: "NCC-01", type: "Nhập hàng", item: "Hạt PE", qty: "2.400 kg", date: "18/12/2026", status: "Đã nhập", tone: "success" as Tone },
  { id: "GDN-202", supplierId: "NCC-01", type: "Nhập hàng", item: "Hạt HD", qty: "1.600 kg", date: "16/12/2026", status: "Đã nhập", tone: "success" as Tone },
  { id: "GDN-203", supplierId: "NCC-01", type: "Trả hàng", item: "Hạt PP", qty: "120 kg", date: "14/12/2026", status: "Đã trả NCC", tone: "info" as Tone },
  { id: "GDN-204", supplierId: "NCC-02", type: "Nhập hàng", item: "Trục in", qty: "2 bộ", date: "15/12/2026", status: "Đã nhập", tone: "success" as Tone },
  { id: "GDN-205", supplierId: "NCC-03", type: "Nhập hàng", item: "Màng OPP", qty: "900 kg", date: "12/12/2026", status: "Chờ giao", tone: "warning" as Tone },
];

export function workflowForPo(po: string) {
  if (workflowByPo[po]) return workflowByPo[po];
  const order = orders.find((o) => o.id === po);
  if (!order) return [];
  const steps = [
    "Kinh doanh",
    "Thiết kế / duyệt mẫu",
    "Nhập liệu",
    "Kế hoạch",
    "Thổi",
    "Chia cuộn / Xếp",
    "In",
    "Cắt",
    "QC & Kho thành phẩm",
    "Giao hàng",
  ];
  const current =
    order.stage === "Thiết kế"
      ? 1
      : order.stage === "Thổi"
        ? 4
        : order.stage === "Chia cuộn / Xếp"
          ? 5
          : order.stage === "In"
            ? 6
            : order.stage === "Cắt"
              ? 7
              : order.stage === "QC"
                ? 8
                : order.stage === "Giao hàng"
                  ? 9
                  : 3;
  return steps.map((name, i) => {
    if (order.status === "Đã giao") return { name, state: "Hoàn thành", tone: "success" as Tone };
    if (i < current) return { name, state: "Hoàn thành", tone: "success" as Tone };
    if (i === current) {
      return {
        name,
        state: order.dueTone === "danger" ? "Trễ / đang xử lý" : "Đang thực hiện",
        tone: (order.dueTone === "danger" ? "danger" : "info") as Tone,
      };
    }
    return { name, state: "Chưa bắt đầu", tone: "neutral" as Tone };
  });
}
