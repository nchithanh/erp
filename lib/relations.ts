import { lots, materials, suppliers } from "./seed";
import type { Lot, Product } from "./types";

export const WAREHOUSE_LABEL: Record<Lot["warehouse"], string> = {
  nvl: "Kho nguyên liệu",
  btp: "Kho bán thành phẩm",
  tp: "Kho thành phẩm",
};

export function relatedMaterials(product?: Product | null) {
  if (!product) return [];
  const ids = new Set<string>([`NVL-${product.material}`]);
  if (product.print) ids.add("NVL-INK");
  const found = materials.filter((m) => ids.has(m.id));
  return found.length > 0 ? found : materials.slice(0, 2);
}

export function relatedSuppliers(product?: Product | null) {
  if (!product) return [];
  return suppliers.filter(
    (s) =>
      s.item.toUpperCase().includes(product.material.toUpperCase()) ||
      (product.print && s.item.toLowerCase().includes("trục in")),
  );
}

export function materialStock(materialId: string) {
  return lots
    .filter((l) => l.sku === materialId && l.warehouse === "nvl")
    .reduce((sum, l) => sum + l.qty, 0);
}

export function lotsForMaterials(materialIds: string[]) {
  return lots.filter((l) => l.warehouse === "nvl" && materialIds.includes(l.sku));
}

export function lotsForProduct(productId: string) {
  return lots.filter((l) => l.sku === productId);
}

export function tpLotsForOrderItem(orderId: string, productId: string) {
  return lots.filter(
    (l) => l.warehouse === "tp" && l.sku === productId && (!l.po || l.po === orderId),
  );
}

export function lotsForOrder(orderId: string, productIds: string[]) {
  const ids = new Set(productIds);
  return lots.filter((l) => ids.has(l.sku) && (!l.po || l.po === orderId));
}

export function pct(part: number, whole: number) {
  if (!whole) return "0%";
  return `${Math.round((part / whole) * 100)}%`;
}
