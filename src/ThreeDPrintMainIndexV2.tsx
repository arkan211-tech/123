import React, { useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  Calculator,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Copy,
  Download,
  FileJson,
  FolderOpen,
  LayoutDashboard,
  Package2,
  Pencil,
  Receipt,
  Save,
  Trash2,
  Wrench,
} from "lucide-react";

const STORAGE_KEY = "three_d_print_orders_v2";
const FILAMENTS_KEY = "three_d_filaments_v2";
const PRINTERS_KEY = "three_d_printers_v2";
const statuses = ["Новый", "В работе", "Закончен"] as const;
const allStatusesValue = "Все статусы";
const weekdayLabels = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const views = [
  { value: "dashboard", label: "Дашборд", icon: LayoutDashboard },
  { value: "calculator", label: "Калькулятор", icon: Calculator },
  { value: "orders", label: "Заказы", icon: Package2 },
  { value: "directories", label: "Справочники", icon: FolderOpen },
] as const;

type Status = (typeof statuses)[number];
type PaymentStatus = "Не оплачен" | "Частично оплачен" | "Оплачен";
type QuickPeriod = "today" | "week" | "month" | "all";
type ViewMode = (typeof views)[number]["value"];

type FilamentOption = {
  id: string;
  materialName: string;
  manufacturer: string;
  pricePerKg: number;
};

type PrinterOption = {
  id: string;
  brand: string;
  model: string;
};

type Order = {
  id: string;
  number: string;
  name: string;
  clientName: string;
  clientPhone: string;
  executor: string;
  status: Status;
  paymentStatus: PaymentStatus;
  deadline: string;
  comment: string;
  materialName: string;
  manufacturer: string;
  color: string;
  printerBrand: string;
  printerModel: string;
  printerName: string;
  quantity: number;
  printTimeHours: number;
  hourlyRate: number;
  postEnabled: boolean;
  extrasEnabled: boolean;
  total: number;
  totalPerItem: number;
  prepayment: number;
  balanceDue: number;
  createdAt: string;
  updatedAt?: string;
  modelFileName: string;
  modelFilePath: string;
  orderPhotos: string[];
};

type Calc = {
  quantity: number;
  materialName: string;
  manufacturer: string;
  color: string;
  printerBrand: string;
  printerModel: string;
  printerName: string;
  pricePerKg: number;
  printTimeHours: number;
  hourlyRate: number;
  printTotalPerItem: number;
  printTotal: number;
  postTotalPerItem: number;
  postTotal: number;
  extrasTotalPerItem: number;
  extrasTotal: number;
  subtotal: number;
  markupPercent: number;
  markupValue: number;
  prepayment: number;
  balanceDue: number;
  total: number;
  totalPerItem: number;
};

type DashboardStats = {
  totalOrders: number;
  newOrders: number;
  inProgressOrders: number;
  completedOrders: number;
  totalRevenue: number;
  totalPrepayment: number;
  totalOutstanding: number;
  fullyPaid: number;
  partialPaid: number;
  unpaid: number;
  overdueOrders: number;
  urgentOrders: number;
};

const defaultFilaments: FilamentOption[] = [
  { id: "f1", materialName: "PLA", manufacturer: "eSUN", pricePerKg: 1400 },
  { id: "f2", materialName: "PETG", manufacturer: "eSUN", pricePerKg: 1800 },
  { id: "f3", materialName: "PETG-CF", manufacturer: "BestFilament", pricePerKg: 2400 },
];

const defaultPrinters: PrinterOption[] = [
  { id: "p1", brand: "Bambu Lab", model: "P1S" },
  { id: "p2", brand: "Bambu Lab", model: "X1 Carbon" },
  { id: "p3", brand: "Creality", model: "K1 Max" },
];

const money = (value: number) =>
  new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);

const toNumber = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

const uid = (prefix = "id") =>
  `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

const createOrderNumber = (orders: Order[]) =>
  `ORD-${String(orders.length + 1).padStart(4, "0")}`;

const toCsvValue = (value: unknown) =>
  `"${String(value ?? "").replaceAll('"', '""')}"`;

function toDateInputValue(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getMonthLabel(date: Date) {
  return new Intl.DateTimeFormat("ru-RU", {
    month: "long",
    year: "numeric",
  }).format(date);
}

function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function getCalendarDays(viewDate: Date) {
  const start = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
  const firstWeekday = (start.getDay() + 6) % 7;
  const gridStart = new Date(start);
  gridStart.setDate(start.getDate() - firstWeekday);
  return Array.from({ length: 42 }, (_, index) => {
    const current = new Date(gridStart);
    current.setDate(gridStart.getDate() + index);
    return current;
  });
}

function isDateWithinRange(day: Date, from: string, to: string) {
  const value = toDateInputValue(day);
  if (from && value < from) return false;
  if (to && value > to) return false;
  return true;
}

function formatDateTime(value?: string) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? "—"
    : new Intl.DateTimeFormat("ru-RU", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(d);
}

function derivePaymentStatus(
  prepayment: number,
  total: number,
): PaymentStatus {
  const p = Math.max(0, prepayment || 0);
  const t = Math.max(0, total || 0);
  if (t <= 0 || p <= 0) return "Не оплачен";
  if (p >= t) return "Оплачен";
  return "Частично оплачен";
}

function getDeadlineState(deadline: string, status: Status) {
  if (!deadline || status === "Закончен") return "normal" as const;
  const due = new Date(`${deadline}T23:59:59`);
  if (Number.isNaN(due.getTime())) return "normal" as const;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dueDay = new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime();
  const diffDays = Math.round((dueDay - today) / 86400000);
  if (diffDays < 0) return "overdue" as const;
  if (diffDays <= 2) return "urgent" as const;
  return "normal" as const;
}

function buildOrdersCsv(orders: Order[]) {
  const headers = [
    "Номер заказа",
    "Название",
    "Клиент",
    "Телефон",
    "Исполнитель",
    "Статус",
    "Статус оплаты",
    "Дедлайн",
    "Материал",
    "Производитель",
    "Цвет",
    "Бренд принтера",
    "Модель принтера",
    "Количество",
    "Время печати (ч)",
    "Ставка печати",
    "Итог",
    "Цена за 1 шт",
    "Предоплата",
    "Остаток",
    "Файл модели",
    "Путь к файлу",
    "Создан",
    "Обновлен",
    "Комментарий",
  ];

  const rows = orders.map((o) => [
    o.number,
    o.name,
    o.clientName,
    o.clientPhone,
    o.executor,
    o.status,
    derivePaymentStatus(o.prepayment, o.total),
    o.deadline,
    o.materialName,
    o.manufacturer,
    o.color,
    o.printerBrand,
    o.printerModel,
    o.quantity,
    o.printTimeHours,
    o.hourlyRate,
    o.total,
    o.totalPerItem,
    o.prepayment,
    o.balanceDue,
    o.modelFileName,
    o.modelFilePath,
    formatDateTime(o.createdAt),
    formatDateTime(o.updatedAt),
    o.comment,
  ]);

  return [headers, ...rows]
    .map((row) => row.map(toCsvValue).join(";"))
    .join("\n");
}

function loadLocalJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const saved = window.localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function filesToDataUrls(files: FileList | null) {
  if (!files?.length) return [] as string[];
  const items = Array.from(files).slice(0, 5);
  return Promise.all(
    items.map(
      (file) =>
        new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ""));
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(file);
        }),
    ),
  );
}

function runSelfChecks() {
  console.assert(
    derivePaymentStatus(0, 100) === "Не оплачен",
    "payment test 1",
  );
  console.assert(
    derivePaymentStatus(50, 100) === "Частично оплачен",
    "payment test 2",
  );
  console.assert(
    derivePaymentStatus(100, 100) === "Оплачен",
    "payment test 3",
  );
  console.assert(
    toDateInputValue(new Date("2026-03-28T00:00:00")) === "2026-03-28",
    "date input test",
  );
  console.assert(
    buildOrdersCsv([]).includes("Номер заказа"),
    "csv header test",
  );
}
runSelfChecks();

function UiCard({
  title,
  icon: Icon,
  right,
  children,
}: {
  title: string;
  icon?: React.ComponentType<{ className?: string }>;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card className="rounded-3xl shadow-sm">
      <CardHeader>
        <div className="flex items-center justify-between gap-4">
          <CardTitle className="flex items-center gap-2 text-xl">
            {Icon ? <Icon className="h-5 w-5" /> : null}
            {title}
          </CardTitle>
          {right}
        </div>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function StatCard({
  title,
  value,
  hint,
  onClick,
}: {
  title: string;
  value: React.ReactNode;
  hint?: string;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full rounded-2xl border bg-white p-4 text-left shadow-sm transition hover:bg-slate-50"
    >
      <div className="text-sm text-slate-500">{title}</div>
      <div className="mt-2 text-2xl font-semibold text-slate-900">{value}</div>
      {hint ? <div className="mt-1 text-xs text-slate-500">{hint}</div> : null}
    </button>
  );
}

function Row({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: React.ReactNode;
  strong?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <span
        className={
          strong
            ? "text-sm font-semibold text-slate-900"
            : "text-sm text-slate-600"
        }
      >
        {label}
      </span>
      <span
        className={
          strong
            ? "text-sm font-semibold text-slate-900 text-right"
            : "text-sm text-slate-800 text-right"
        }
      >
        {value}
      </span>
    </div>
  );
}

function SectionToggle({
  enabled,
  onChange,
  label,
}: {
  enabled: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-sm text-slate-600">{label}</span>
      <Switch checked={enabled} onCheckedChange={onChange} />
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  type = "text",
  disabled = false,
}: {
  label: string;
  value: string | number;
  onChange?: (value: string) => void;
  type?: string;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Input
        type={type}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        disabled={disabled}
      />
    </div>
  );
}

function NumField({
  label,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Input
        type="number"
        value={value}
        onChange={(e) => onChange(toNumber(e.target.value))}
        disabled={disabled}
      />
    </div>
  );
}

function LabeledSelect({
  label,
  value,
  onChange,
  items,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  items: Array<{ value: string; label: string }>;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export default function ThreeDPrintMainIndexV2() {
  return <div />;
}
