import {
  BookOpen, Calculator, Camera, Check, ChevronLeft, ChevronRight, ClipboardList, Clock, Copy, Delete,
  Ellipsis, FileText, Flame, GripVertical, House, Lock, Package, PenLine, Plus, Search, Shield, ShieldCheck,
  SlidersHorizontal, Sparkles, Thermometer, TriangleAlert, Truck, UserCheck, Bell, X, LogOut, LockOpen, MessageCircle,
  WifiOff, Download, Eye, Calendar, Image, History, ArrowRight, QrCode, ExternalLink, Filter, Minus, TrendingUp, TrendingDown, Pencil,
  type LucideIcon,
} from "lucide-react";

/** Nombres iguales a los íconos de Figma (página "Sistema", componentes icon/*). */
const iconos = {
  thermometer: Thermometer,
  truck: Truck,
  sparkles: Sparkles,
  "user-check": UserCheck,
  flame: Flame,
  camera: Camera,
  "chevron-right": ChevronRight,
  "chevron-left": ChevronLeft,
  check: Check,
  alert: TriangleAlert,
  home: House,
  clipboard: ClipboardList,
  package: Package,
  book: BookOpen,
  file: FileText,
  sliders: SlidersHorizontal,
  plus: Plus,
  grip: GripVertical,
  lock: Lock,
  pen: PenLine,
  bell: Bell,
  copy: Copy,
  clock: Clock,
  search: Search,
  calculator: Calculator,
  shield: Shield,
  "shield-check": ShieldCheck,
  more: Ellipsis,
  x: X,
  delete: Delete,
  "log-out": LogOut,
  unlock: LockOpen,
  message: MessageCircle,
  "wifi-off": WifiOff,
  download: Download,
  eye: Eye,
  calendar: Calendar,
  image: Image,
  history: History,
  "arrow-right": ArrowRight,
  qr: QrCode,
  "external-link": ExternalLink,
  filter: Filter,
  minus: Minus,
  "trending-up": TrendingUp,
  "trending-down": TrendingDown,
  pencil: Pencil,
} satisfies Record<string, LucideIcon>;

export type NombreIcono = keyof typeof iconos;

/** Nombres que manda el backend y no coinciden con Figma. */
const alias: Record<string, NombreIcono> = {
  "package-check": "truck",
  "clipboard-list": "clipboard",
  "shield-alert": "shield",
};

/** Convierte un nombre de ícono que llega como texto (p. ej. desde una plantilla) en uno válido. */
export function iconoSeguro(nombre: string | null | undefined, porDefecto: NombreIcono = "clipboard"): NombreIcono {
  if (!nombre) return porDefecto;
  if (nombre in iconos) return nombre as NombreIcono;
  return alias[nombre] ?? porDefecto;
}

type Props = {
  nombre: NombreIcono;
  /** Tamaño en px. En Figma: 24 por defecto; 22 en pestañas, 19 en mosaicos, 16 en filas. */
  tamano?: number;
  className?: string;
  /** Texto para lectores de pantalla. Sin él, el ícono es decorativo. */
  etiqueta?: string;
};

export function Icono({ nombre, tamano = 24, className, etiqueta }: Props) {
  const Componente = iconos[nombre];
  return (
    <Componente
      size={tamano}
      strokeWidth={1.75}
      className={className}
      aria-hidden={etiqueta ? undefined : true}
      aria-label={etiqueta}
      role={etiqueta ? "img" : undefined}
      focusable="false"
    />
  );
}
