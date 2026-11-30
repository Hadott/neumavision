import type { Account, DashboardFinding, Detection, DetectionProgress, Faena, Health, InferenceHealth, InferenceInstance, ManualCriticality, Mission, MissionImage, MissionSummary, RepairStatus, ReviewStatus, Session } from "./types";

// Por defecto la API se llama en la misma dirección del sitio; Vite la redirige al backend.
const API_URL = import.meta.env.VITE_API_URL || "/api/v1";
const LOGIN_TIMEOUT_MS = 15_000;

const SESSION_KEY = "neumavision.session";
let currentSession: Session | null = loadSession();
let onUnauthorized: (() => void) | null = null;

function loadSession(): Session | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export function getSession(): Session | null {
  return currentSession;
}

export function setSession(session: Session | null) {
  currentSession = session;
  try {
    if (session) window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // Si el navegador bloquea el almacenamiento, la sesión dura solo mientras la pestaña esté abierta.
  }
}

export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler;
}

function authHeaders(): Record<string, string> {
  return currentSession ? { Authorization: `Bearer ${currentSession.token}` } : {};
}

function withFaena(path: string, faenaId?: string) {
  return faenaId ? `${path}?faena_id=${encodeURIComponent(faenaId)}` : path;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { ...authHeaders(), ...(init?.headers ?? {}) }
    });
  } catch {
    throw new Error("No se pudo conectar con el servidor. Cierra y vuelve a ejecutar npm run dev.");
  }
  if (response.status === 404 && path === "/auth/login") {
    throw new Error("El servidor no tiene el inicio de sesión. Reinicia el backend para cargar los cambios.");
  }
  if (response.status === 401 && currentSession) {
    onUnauthorized?.();
  }
  if (!response.ok) {
    const fallback = response.status >= 500
      ? "No se pudo conectar con el servidor. Cierra y vuelve a ejecutar npm run dev."
      : "No fue posible completar la solicitud";
    const payload = await response.json().catch(() => ({ detail: fallback }));
    throw new Error(typeof payload.detail === "string" ? payload.detail : `Error ${response.status}`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const api = {
  health: () => request<Health>("/health"),
  startInference: () => request<{ status: "accepted" }>("/inference/start", { method: "POST" }),
  stopInference: () => request<{ status: "stopping" | "already_stopped" }>("/inference/stop", { method: "POST" }),
  inferenceHealth: () => request<InferenceHealth>("/inference/health"),
  inferenceInstance: () => request<InferenceInstance>("/inference/instance"),
  setInferenceAutoShutdown: (enabled: boolean, idleTimeoutSeconds?: number) =>
    request<{ idle_timeout_seconds: number }>("/inference/auto-shutdown", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled, idle_timeout_seconds: idleTimeoutSeconds }),
    }),

  login: async (correo: string, contrasena: string) => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), LOGIN_TIMEOUT_MS);
    try {
      return await request<Session>("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ correo, contrasena }),
        signal: controller.signal,
      });
    } catch (error) {
      if (controller.signal.aborted) {
        throw new Error("El servidor tardó demasiado en responder. Intenta de nuevo.");
      }
      throw error;
    } finally {
      window.clearTimeout(timeout);
    }
  },

  me: () => request<Account>("/auth/me"),

  faenas: () => request<Faena[]>("/auth/faenas"),
  createFaena: (nombre: string) =>
    request<Faena>("/auth/admin/faenas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nombre })
    }),
  updateFaena: (id: string, nombre: string) =>
    request<Faena>(`/auth/admin/faenas/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nombre })
    }),
  deleteFaena: (id: string) =>
    request<void>(`/auth/admin/faenas/${id}`, { method: "DELETE" }),
  users: () => request<Account[]>("/auth/admin/usuarios"),
  createUser: (nombre: string, correo: string, contrasena: string, rol: Account["rol"], id_faena: string | null) =>
    request<Account>("/auth/admin/usuarios", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nombre, correo, contrasena, rol, id_faena })
    }),
  resetUserPassword: (id: string, contrasena: string) =>
    request<void>(`/auth/admin/usuarios/${id}/password`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contrasena })
    }),

  listMissions: (faenaId?: string) => request<MissionSummary[]>(withFaena("/missions", faenaId)),

  getMission: (id: string) => request<Mission>(`/missions/${id}`),

  createMission: (name: string, segment: string, files: File[], faenaId: string | undefined,
    onUpload: (loaded: number, total: number) => void, signal: AbortSignal) => {
    const body = new FormData();
    body.append("name", name);
    body.append("segment", segment);
    if (faenaId) body.append("faena_id", faenaId);
    files.forEach((file) => body.append("files", file));
    return new Promise<Mission>((resolve, reject) => {
      signal.throwIfAborted();
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${API_URL}/missions`);
      xhr.responseType = "json";
      Object.entries(authHeaders()).forEach(([key, value]) => xhr.setRequestHeader(key, value));
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) onUpload(event.loaded, event.total);
      };
      let uploadComplete = false;
      xhr.upload.onload = () => {
        uploadComplete = true;
        onUpload(1, 1);
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300 && xhr.response) {
          resolve(xhr.response as Mission);
          return;
        }
        if (xhr.status === 401 && currentSession) onUnauthorized?.();
        const detail = xhr.response?.detail;
        reject(new Error(typeof detail === "string" ? detail : `No fue posible cargar la misión (HTTP ${xhr.status}).`));
      };
      xhr.onerror = () => reject(new Error("Se perdió la conexión durante la carga de imágenes."));
      const cancelUpload = () => {
        if (!uploadComplete) xhr.abort();
      };
      xhr.onabort = () => reject(new Error("Subida cancelada. Las imágenes siguen seleccionadas."));
      xhr.onloadend = () => signal.removeEventListener("abort", cancelUpload);
      signal.addEventListener("abort", cancelUpload, { once: true });
      xhr.send(body);
    });
  },

  deleteMission: (missionId: string) =>
    fetch(`${API_URL}/missions/${missionId}`, { method: "DELETE", headers: authHeaders() }).then((response) => {
      if (response.status === 401) onUnauthorized?.();
      if (!response.ok && response.status !== 204) {
        throw new Error(`Error ${response.status}`);
      }
    }),

  detect: (missionId: string) => request<Mission>(`/missions/${missionId}/detect`, { method: "POST" }),
  detectionProgress: (missionId: string) => request<DetectionProgress | null>(
    `/missions/${missionId}/detect/progress`, { cache: "no-store" }
  ),
  reviewDetection: (missionId: string, detectionId: string, reviewStatus: ReviewStatus) =>
    request<Detection>(`/missions/${missionId}/detections/${detectionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ review_status: reviewStatus })
    }),

  updateRepairStatus: (missionId: string, detectionId: string, repairStatus: RepairStatus) =>
    request<Detection>(`/missions/${missionId}/detections/${detectionId}/repair`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ repair_status: repairStatus })
    }),

  updateImageCriticality: (missionId: string, imageId: string, criticidad: ManualCriticality | null) =>
    request<MissionImage>(`/missions/${missionId}/images/${imageId}/criticidad`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ criticidad_manual: criticidad })
    }),

  dashboardFindings: (faenaId?: string) => request<DashboardFinding[]>(withFaena("/dashboard/findings", faenaId)),

  imageBlob: async (path: string, signal?: AbortSignal) => {
    const token = currentSession?.token;
    const url = `${API_URL.replace(/\/api\/v1$/, "")}${path}`;
    const response = await fetch(url, { headers: authHeaders(), signal, cache: "no-store" });
    if (response.status === 401 && token && token === currentSession?.token) onUnauthorized?.();
    if (!response.ok) throw new Error("No se pudo cargar la imagen");
    return response.blob();
  },

  downloadReport: async (missionId: string, view: "ambas" | "segmentacion" | "rocas" = "ambas") => {
    const response = await fetch(`${API_URL}/missions/${missionId}/report?vista=${view}`, { headers: authHeaders() });
    if (response.status === 401) onUnauthorized?.();
    if (!response.ok) throw new Error("No fue posible generar el informe");
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `informe-${missionId.slice(0, 8)}.pdf`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
};
