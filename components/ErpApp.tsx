"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AccountingDebtsPage,
  AccountingOverviewPage,
  AccountingReportPage,
  ExpensesPage,
  RevenuePage,
  VoucherPage,
} from "./Accounting";
import { Dashboard } from "./Dashboard";
import { BaoCaoPage, DocsLibraryPage } from "./ExtraViews";
import { FactoryFloor } from "./FactoryFloor";
import { LoginPage } from "./LoginPage";
import {
  AclPage,
  ApprovalPage,
  AuditPage,
  BomPage,
  ConfigPage,
  CustomerDetail,
  CustomersPage,
  DataEntryPage,
  DebtsPage,
  DeliveryPage,
  DesignPage,
  MachinesPage,
  MaterialNeedPage,
  MaterialsPage,
  NoticesPage,
  OrdersPage,
  PlanPage,
  ProductsPage,
  ProgressPage,
  PurchasePage,
  QcPage,
  QuotesPage,
  SampleApprovePage,
  SpecsPage,
  StaffPage,
  StagePage,
  SuppliersPage,
  TasksPage,
  WarehousePage,
  WorkOrderDetail,
  WorkOrdersPage,
} from "./ModuleViews";
import { OrderDetail } from "./OrderDetail";
import { ProductDetail } from "./ProductDetail";
import { Shell } from "./Shell";
import { FactoryFloorSkeleton, PageSkeleton, type SkeletonVariant } from "./Skeleton";
import { currentHash, go, parseHash } from "@/lib/hash";
import { ROLE_KEY, roleById } from "@/lib/roles";
import type { RoleId, StageId } from "@/lib/types";

const SKELETON_MIN_MS = 500;

function skeletonVariant(path: string, id?: string): SkeletonVariant {
  if (path === "/") return "dashboard";
  if (
    id &&
    (path === "/don-hang" ||
      path === "/mat-hang" ||
      path === "/khach-hang" ||
      path === "/thiet-ke" ||
      path === "/lenh-san-xuat")
  ) {
    return "detail";
  }
  return "table";
}

function View({ hash, role }: { hash: string; role: RoleId }) {
  const { path, id } = parseHash(hash);

  if (path === "/xuong") return <FactoryFloor role={role} />;
  if (path === "/") {
    if (role === "xuong") return <FactoryFloor role={role} />;
    return <Dashboard />;
  }
  if (path === "/bao-cao") return <BaoCaoPage />;
  if (path === "/ke-toan") return <AccountingOverviewPage />;
  if (path === "/ke-toan/doanh-thu") return <RevenuePage />;
  if (path === "/ke-toan/chi-phi") return <ExpensesPage />;
  if (path === "/ke-toan/cong-no") return <AccountingDebtsPage />;
  if (path === "/ke-toan/chung-tu") return <VoucherPage />;
  if (path === "/ke-toan/bao-cao") return <AccountingReportPage />;
  if (path === "/thong-bao") return <NoticesPage />;
  if (path === "/tai-lieu") return <DocsLibraryPage />;
  if (path === "/viec") return <TasksPage />;
  if (path === "/khach-hang") return id ? <CustomerDetail id={id} /> : <CustomersPage />;
  if (path === "/don-hang") return id ? <OrderDetail id={id} /> : <OrdersPage />;
  if (path === "/bao-gia") return <QuotesPage />;
  if (path === "/giao-hang") return <DeliveryPage />;
  if (path === "/cong-no") return <DebtsPage />;
  if (path === "/thiet-ke") return <DesignPage id={id} />;
  if (path === "/duyet-mau") return <SampleApprovePage />;
  if (path === "/nhap-lieu") return <DataEntryPage />;
  if (path === "/mua-hang") return <PurchasePage />;
  if (path === "/ke-hoach") return <PlanPage />;
  if (path === "/lenh-san-xuat") return id ? <WorkOrderDetail id={id} /> : <WorkOrdersPage />;
  if (path === "/nhu-cau-nvl") return <MaterialNeedPage />;
  if (path === "/tien-do") return <ProgressPage />;
  if (path === "/san-xuat/thoi") return <StagePage stage={"thoi" as StageId} />;
  if (path === "/san-xuat/chia-cuon") return <StagePage stage={"chia-cuon" as StageId} />;
  if (path === "/san-xuat/in") return <StagePage stage={"in" as StageId} />;
  if (path === "/san-xuat/cat") return <StagePage stage={"cat" as StageId} />;
  if (path === "/kho/nvl") return <WarehousePage kind="nvl" />;
  if (path === "/kho/btp") return <WarehousePage kind="btp" />;
  if (path === "/kho/tp") return <WarehousePage kind="tp" />;
  if (path === "/kho/phieu") return <WarehousePage kind="phieu" />;
  if (path === "/kho/lo") return <WarehousePage kind="lo" />;
  if (path === "/qc") return <QcPage view="list" />;
  if (path === "/qc/loi") return <QcPage view="loi" />;
  if (path === "/qc/xu-ly") return <QcPage view="xu-ly" />;
  if (path === "/qc/truy-xuat") return <QcPage view="truy-xuat" />;
  if (path === "/mat-hang") return id ? <ProductDetail id={id} /> : <ProductsPage />;
  if (path === "/nvl") return <MaterialsPage />;
  if (path === "/may") return <MachinesPage />;
  if (path === "/thong-so") return <SpecsPage />;
  if (path === "/bom") return <BomPage />;
  if (path === "/ncc") return <SuppliersPage />;
  if (path === "/nhan-su") return <StaffPage />;
  if (path === "/phan-quyen") return <AclPage />;
  if (path === "/phe-duyet") return <ApprovalPage />;
  if (path === "/nhat-ky") return <AuditPage />;
  if (path === "/cau-hinh") return <ConfigPage />;
  return (
    <div className="panel empty">
      Không có màn hình {path}.{" "}
      <button type="button" className="btn" onClick={() => go("#/")}>
        Về dashboard
      </button>
    </div>
  );
}

export function ErpApp() {
  const [ready, setReady] = useState(false);
  const [role, setRole] = useState<RoleId | null>(null);
  const [hash, setHash] = useState("#/");
  const [loading, setLoading] = useState(false);
  const skeletonTimer = useRef<number | null>(null);

  const startSkeleton = useCallback(() => {
    setLoading(true);
    if (skeletonTimer.current !== null) window.clearTimeout(skeletonTimer.current);
    skeletonTimer.current = window.setTimeout(() => {
      setLoading(false);
      skeletonTimer.current = null;
    }, SKELETON_MIN_MS);
  }, []);

  useEffect(() => {
    const stored = window.localStorage.getItem(ROLE_KEY) as RoleId | null;
    if (stored) {
      setRole(stored);
      startSkeleton();
    }
    setHash(currentHash());
    const onHash = () => {
      setHash(currentHash());
      startSkeleton();
    };
    window.addEventListener("hashchange", onHash);
    setReady(true);
    return () => {
      window.removeEventListener("hashchange", onHash);
      if (skeletonTimer.current !== null) window.clearTimeout(skeletonTimer.current);
    };
  }, [startSkeleton]);

  function pick(next: RoleId) {
    window.localStorage.setItem(ROLE_KEY, next);
    setRole(next);
    startSkeleton();
    go(roleById(next).home);
  }

  function logout() {
    window.localStorage.removeItem(ROLE_KEY);
    setRole(null);
    go("#/");
    setHash("#/");
  }

  if (!ready) return <div className="app-root" />;

  const parsed = parseHash(hash);
  const isFactory = parsed.path === "/xuong" || (role === "xuong" && parsed.path === "/");
  const variant = skeletonVariant(parsed.path, parsed.id);

  return (
    <div className="app-root">
      {!role ? (
        <LoginPage onLogin={pick} />
      ) : isFactory ? (
        loading ? (
          <FactoryFloorSkeleton />
        ) : (
          <FactoryFloor role={role} />
        )
      ) : (
        <Shell role={role} hash={hash} onLogout={logout}>
          {loading ? <PageSkeleton variant={variant} /> : <View hash={hash} role={role} />}
        </Shell>
      )}
    </div>
  );
}
