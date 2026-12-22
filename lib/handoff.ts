import { auditLogs, defects, designs, lots, orderItemsList, orderProductIds, orders, products, workOrders, workflowForPo } from "./seed";
import type { Order, Tone } from "./types";

export type HandoffInfo = {
  po: string;
  stepName: string;
  state: string;
  tone: Tone;
  owner: string;
  nextAction: string;
  nextHref?: string;
  ctaLabel?: string;
  condition: string;
  blocker?: string;
  blockerHref?: string;
  blockerLabel?: string;
  blockerTone?: Tone;
};

const DONE_STATES = new Set(["Hoàn thành", "Đã phát hành lệnh", "Không áp dụng", "Không in — bỏ qua", "Đã giao"]);

function latestDesign(po: string) {
  const list = designs.filter((d) => d.po === po);
  if (list.length === 0) return undefined;
  return [...list].sort((a, b) => Number(b.version.replace(/\D/g, "")) - Number(a.version.replace(/\D/g, "")))[0];
}

function stepMeta(name: string, order: Order, print: boolean): Omit<HandoffInfo, "po" | "stepName" | "state" | "tone"> {
  switch (name) {
    case "Kinh doanh":
      return {
        owner: `Kinh doanh · phụ trách ${order.sales}`,
        nextAction: "Xác nhận đủ thông tin đơn hàng và chuyển Thiết kế",
        nextHref: `#/don-hang/${order.id}`,
        ctaLabel: "Mở hồ sơ PO",
        condition: "Có khách hàng, mặt hàng, sản lượng và hạn giao; mẫu được chuyển sang Thiết kế.",
      };
    case "Thiết kế / duyệt mẫu":
      return {
        owner: "Thiết kế · đối chiếu khách hàng duyệt mẫu",
        nextAction: "Duyệt mẫu với khách hàng",
        nextHref: "#/duyet-mau",
        ctaLabel: "Mở duyệt mẫu",
        condition: "Khách đồng ý mẫu (nếu yêu cầu chỉnh sửa thì quay lại Thiết kế làm phiên bản mới).",
      };
    case "Nhập liệu":
      return {
        owner: "Nhập liệu",
        nextAction: "Chuẩn hóa thông số đầu vào và chuyển Kế hoạch",
        nextHref: "#/nhap-lieu",
        ctaLabel: "Mở nhập liệu",
        condition: "Hồ sơ mẫu đã duyệt và đủ thông tin kỹ thuật để lập lệnh sản xuất.",
      };
    case "Kế hoạch":
      return {
        owner: "Kế hoạch · Phạm Thu Hà",
        nextAction: "Phát hành lệnh sản xuất (LSX) cho công đoạn đầu",
        nextHref: "#/ke-hoach",
        ctaLabel: "Mở kế hoạch",
        condition: "Đơn đã đủ thông tin nhập liệu; phân bổ đúng máy theo công đoạn.",
      };
    case "Thổi":
      return {
        owner: "Xưởng · Tổ Thổi (Lê Văn Hùng)",
        nextAction: "Báo cáo sản lượng Thổi rồi chuyển Chia cuộn / Xếp",
        nextHref: "#/san-xuat/thoi",
        ctaLabel: "Mở công đoạn Thổi",
        condition:
          "Cân bằng Xuất SX = Đạt + Phế phẩm + Trả về + Hao hụt; chuyển Chia cuộn / Xếp" +
          (print ? " → In (nếu có) → Cắt." : ". Sản phẩm không in nên bỏ qua công đoạn In."),
      };
    case "Chia cuộn / Xếp":
      return {
        owner: "Xưởng · Chia cuộn / Xếp",
        nextAction: "Báo cáo sản lượng Chia cuộn / Xếp",
        nextHref: "#/san-xuat/chia-cuon",
        ctaLabel: "Mở Chia cuộn / Xếp",
        condition: print
          ? "Cân bằng đầu ra đạt; sản phẩm có in chuyển sang In (nếu có), sau đó Cắt."
          : "Sản phẩm không in — bỏ qua công đoạn In, chuyển thẳng Cắt.",
      };
    case "In":
      return print
        ? {
            owner: "Xưởng · In",
            nextAction: "Báo cáo sản lượng In rồi chuyển Cắt",
            nextHref: "#/san-xuat/in",
            ctaLabel: "Mở công đoạn In",
            condition: "Chỉ áp dụng khi đơn hàng yêu cầu in; hoàn tất In mới chuyển Cắt.",
          }
        : {
            owner: "Không áp dụng",
            nextAction: "Bỏ qua In — chuyển thẳng sang Cắt",
            nextHref: "#/san-xuat/cat",
            ctaLabel: "Mở công đoạn Cắt",
            condition: "Mặt hàng không yêu cầu in nên công đoạn In không bắt buộc.",
          };
    case "Cắt":
      return {
        owner: "Xưởng · Cắt",
        nextAction: "Báo cáo sản lượng Cắt rồi chuyển QC",
        nextHref: "#/san-xuat/cat",
        ctaLabel: "Mở công đoạn Cắt",
        condition: "Cân bằng Xuất SX = Đạt + Phế phẩm + Trả về + Hao hụt; hàng chuyển QC & Kho thành phẩm.",
      };
    case "QC & Kho thành phẩm":
      return {
        owner: "QC · Trần Thị Hoa & Kho thành phẩm",
        nextAction:
          orderItemsList(order).length > 1
            ? "Ghi nhận kết quả QC cho từng dòng hàng và nhập kho thành phẩm đạt"
            : "Ghi nhận kết quả QC và nhập kho thành phẩm đạt",
        nextHref: "#/qc",
        ctaLabel: "Mở QC",
        condition:
          orderItemsList(order).length > 1
            ? "Lô thành phẩm của từng dòng hàng phải đạt QC trước khi nhập kho TP và trước khi giao hàng."
            : "Lô thành phẩm phải đạt QC trước khi nhập kho TP và trước khi giao hàng.",
      };
    case "Giao hàng":
      return {
        owner: `Kinh doanh · ${order.sales} (phối hợp Kho TP)`,
        nextAction:
          orderItemsList(order).length > 1
            ? "Ghi nhận giao hàng cho từng dòng hàng từ lô thành phẩm đã QC đạt"
            : "Ghi nhận giao hàng cho lô thành phẩm đã QC đạt",
        nextHref: `#/don-hang/${order.id}`,
        ctaLabel: "Mở hồ sơ PO",
        condition:
          orderItemsList(order).length > 1
            ? "Mỗi dòng hàng cần lô TP tương ứng đã QC đạt; ghi đủ ngày giao, sản lượng, người nhận / xe cho từng dòng để chốt công nợ."
            : "Có lô TP đã QC đạt; ghi đủ ngày giao, sản lượng, người nhận / xe để chốt công nợ.",
      };
    default:
      return {
        owner: "Kinh doanh",
        nextAction: "Theo dõi tiến độ đơn hàng",
        nextHref: `#/don-hang/${order.id}`,
        ctaLabel: "Mở hồ sơ PO",
        condition: "Đơn hàng đi theo thứ tự Kinh doanh → Thiết kế → Kế hoạch → Sản xuất → QC → Kho → Giao hàng.",
      };
  }
}

export function handoffForPo(po: string): HandoffInfo | null {
  const order = orders.find((o) => o.id === po);
  if (!order) return null;
  const print = orderProductIds(order).some((id) => products.find((p) => p.id === id)?.print);
  const steps = workflowForPo(po).map((s) =>
    !print && s.name === "In" && !DONE_STATES.has(s.state)
      ? { ...s, state: "Không áp dụng", tone: "neutral" as Tone }
      : s,
  );

  if (order.status === "Đã giao" || steps.every((s) => DONE_STATES.has(s.state))) {
    return {
      po,
      stepName: "Giao hàng",
      state: order.status === "Đã giao" ? "Đã giao" : "Hoàn thành",
      tone: "success",
      owner: "Kinh doanh · Kế toán",
      nextAction: "Theo dõi công nợ & thanh toán của PO",
      nextHref: "#/cong-no",
      ctaLabel: "Mở công nợ",
      condition: "Đã giao đủ sản lượng từ lô TP đạt QC.",
    };
  }

  const idx = steps.findIndex((s) => !DONE_STATES.has(s.state));
  const step = idx >= 0 ? steps[idx] : { name: "Giao hàng", state: "Đang thực hiện", tone: "info" as Tone };
  const meta = stepMeta(step.name, order, print);
  const info: HandoffInfo = {
    po,
    stepName: step.name === "In" && !print ? "In (không áp dụng)" : step.name,
    state: step.state,
    tone: step.tone,
    ...meta,
  };

  if (step.name === "Thiết kế / duyệt mẫu") {
    const design = latestDesign(po);
    if (!design) {
      info.nextAction = "Tạo hồ sơ thiết kế cho PO";
      info.nextHref = "#/thiet-ke";
      info.ctaLabel = "Mở hồ sơ thiết kế";
    } else if (design.status === "Chờ khách hàng duyệt") {
      info.state = "Chờ khách duyệt";
      info.tone = "warning";
      info.nextAction = `Duyệt mẫu ${design.id} (${design.version}) với khách hàng`;
      info.nextHref = "#/duyet-mau";
      info.ctaLabel = "Mở duyệt mẫu";
      info.blocker = `Mẫu ${design.id} ${design.version} đang chờ khách hàng phản hồi — chưa thể chuyển Nhập liệu.`;
      info.blockerTone = "warning";
      info.blockerHref = "#/duyet-mau";
      info.blockerLabel = "Cập nhật kết quả duyệt mẫu";
    } else if (design.status === "Cần chỉnh sửa") {
      info.state = "Cần chỉnh sửa";
      info.tone = "danger";
      info.nextAction = `Chỉnh sửa mẫu ${design.id} theo phản hồi khách và trình duyệt lại`;
      info.nextHref = `#/thiet-ke/${design.id}`;
      info.ctaLabel = "Mở hồ sơ thiết kế";
      info.blocker = `Khách yêu cầu chỉnh sửa mẫu ${design.id} — cần tạo phiên bản mới trước khi duyệt lại.`;
      info.blockerTone = "danger";
      info.blockerHref = `#/thiet-ke/${design.id}`;
      info.blockerLabel = "Mở hồ sơ thiết kế";
    } else if (DONE_STATES.has(design.status) || design.status === "Đã duyệt") {
      // workflow còn chờ nhưng hồ sơ đã duyệt: vẫn chỉ ra bước kế tiếp thực tế.
      info.nextAction = `Mẫu ${design.id} đã duyệt — chuyển Nhập liệu`;
      info.nextHref = "#/nhap-lieu";
      info.ctaLabel = "Mở nhập liệu";
    } else {
      info.nextAction = `Hoàn thiện mẫu ${design.id} và trình khách duyệt`;
      info.nextHref = `#/thiet-ke/${design.id}`;
      info.ctaLabel = "Mở hồ sơ thiết kế";
    }
  }

  if (step.name === "QC & Kho thành phẩm") {
    const blocking = defects.filter((d) => d.po === po && d.status === "Chờ xử lý");
    const watching = defects.filter((d) => d.po === po && d.status === "Theo dõi");
    if (blocking.length > 0 || step.tone === "danger") {
      const d = blocking[0];
      info.blocker = d
        ? `${d.id} · ${d.desc} (${d.qty}, công đoạn ${d.stage}) đang chờ xử lý — QC chưa đạt nên chưa thể nhập kho TP / giao hàng.`
        : "Lô thành phẩm không đạt QC — cần xử lý trước khi nhập kho TP.";
      info.blockerTone = "danger";
      info.blockerHref = "#/qc/xu-ly";
      info.blockerLabel = "Mở xử lý hàng lỗi";
      if (d) info.nextAction = "Lập phương án xử lý hàng lỗi và trình phê duyệt";
      info.nextHref = "#/qc/xu-ly";
      info.ctaLabel = "Mở xử lý hàng lỗi";
    } else if (watching.length > 0) {
      const d = watching[0];
      info.blockerTone = "warning";
      info.blocker = `${d.id} · ${d.desc} (${d.qty}) đang theo dõi — không chặn bước nhưng cần QC xác nhận lại.`;
    }
  }

  if (step.name === "Giao hàng") {
    const wellKnownDefect = defects.some((d) => d.po === po && d.status === "Chờ xử lý");
    const productIds = orderProductIds(order);
    const tpLots = lots.filter(
      (l) => l.sku !== undefined && productIds.includes(l.sku) && l.warehouse === "tp" && (!l.po || l.po === po),
    );
    const passed = tpLots.filter((l) => l.status === "Đã QC đạt");
    if (wellKnownDefect && passed.length === 0) {
      info.blocker = "PO còn lỗi hàng chờ xử lý và chưa có lô TP đạt QC để giao.";
      info.blockerTone = "danger";
      info.blockerHref = "#/qc/xu-ly";
      info.blockerLabel = "Mở xử lý hàng lỗi";
    } else if (passed.length === 0) {
      info.blocker =
        tpLots.length > 0
          ? `Lô TP hiện có (${tpLots.map((l) => l.id).join(", ")}) chưa đạt QC — chưa thể ghi nhận giao hàng.`
          : "Chưa có lô thành phẩm nào cho mặt hàng này — cần nhập kho TP sau khi QC đạt.";
      info.blockerTone = "warning";
      info.blockerHref = "#/kho/tp";
      info.blockerLabel = "Mở kho thành phẩm";
    }
  }

  if (step.name === "Kế hoạch" && workOrders.some((w) => w.po === po)) {
    info.condition = "Đơn đã có lệnh sản xuất; theo dõi tiến độ công đoạn và phát hành bổ sung nếu cần.";
  }

  return info;
}

export function handoffLabelForPo(po: string) {
  const h = handoffForPo(po);
  if (!h) return { owner: "—", next: "—" };
  return { owner: h.owner, next: h.nextAction };
}

export function historyForPo(po: string) {
  const wos = workOrders.filter((w) => w.po === po).map((w) => w.id);
  const dss = designs.filter((d) => d.po === po).map((d) => d.id);
  const needles = [po, ...wos, ...dss];
  return auditLogs
    .filter((l) => needles.some((n) => l.target === n || l.action.includes(n) || l.target.includes(n)))
    .sort((a, b) => b.time.localeCompare(a.time, "vi"));
}
