import { createHash } from "node:crypto"
import { builtinProviders } from "@earendil-works/pi-ai/providers/all"

const PROVIDER_ID = "openrouter"
const CHAT_API = "openai-completions"
const FETCH_TIMEOUT_MS = 15_000
const CATALOG_TTL_MS = 4 * 60 * 60 * 1000
const STORE_VERSION = 1
const PI_LEVELS = ["off", "minimal", "low", "medium", "high", "xhigh", "max"]
const OPENROUTER_COMPAT = {
  thinkingFormat: "openrouter",
  supportsStrictMode: true,
  sendSessionAffinityHeaders: true,
}

type OpenRouterModel = Record<string, any>
type ModelDefinition = Record<string, any>

const baseProvider = builtinProviders().find((provider) => provider.id === PROVIDER_ID)
if (!baseProvider) throw new Error(`Built-in provider "${PROVIDER_ID}" is not available in this pi-ai`)

function isCompleteModel(model: any): boolean {
  return (
    model &&
    (model.type ?? "chat") === "chat" &&
    typeof model.id === "string" &&
    model.id.length > 0 &&
    typeof model.name === "string" &&
    model.name.length > 0 &&
    typeof model.reasoning === "boolean" &&
    Array.isArray(model.input) &&
    model.input.length > 0 &&
    model.input.every((modality: unknown) => modality === "text" || modality === "image") &&
    model.cost &&
    ["input", "output", "cacheRead", "cacheWrite"].every(
      (key) => typeof model.cost[key] === "number" && Number.isFinite(model.cost[key]),
    ) &&
    typeof model.contextWindow === "number" &&
    Number.isFinite(model.contextWindow) &&
    model.contextWindow > 0 &&
    typeof model.maxTokens === "number" &&
    Number.isFinite(model.maxTokens) &&
    model.maxTokens > 0
  )
}

const baseChatModels: ModelDefinition[] = (baseProvider.getModels() as ModelDefinition[]).filter(isCompleteModel)

function builtinModels(): ModelDefinition[] {
  return baseChatModels
}

function positiveNumber(value: unknown): number | undefined {
  const number = typeof value === "string" ? Number(value) : value
  return typeof number === "number" && Number.isFinite(number) && number > 0 ? number : undefined
}

function isZeroPrice(value: unknown): boolean {
  if (value === undefined || value === null || value === "") return true
  const number = typeof value === "string" ? Number(value) : value
  return typeof number === "number" && Number.isFinite(number) && number === 0
}

function isFreeChatModel(row: OpenRouterModel): boolean {
  if (!row || typeof row.id !== "string" || row.id.length === 0) return false
  const pricing = row.pricing && typeof row.pricing === "object" ? row.pricing : {}
  if (!isZeroPrice(pricing.prompt) || !isZeroPrice(pricing.completion)) return false
  for (const value of Object.values(pricing)) {
    if ((typeof value === "number" || typeof value === "string") && !isZeroPrice(value)) return false
  }
  const output = Array.isArray(row.architecture?.output_modalities)
    ? row.architecture.output_modalities
    : []
  if (output.length > 0 && !output.every((modality: unknown) => modality === "text")) return false
  return true
}

function inputModalities(row: OpenRouterModel, base?: ModelDefinition) {
  const raw =
    Array.isArray(row.architecture?.input_modalities) && row.architecture.input_modalities.length > 0
      ? row.architecture.input_modalities
      : Array.isArray(base?.input) && base.input.length > 0
        ? base.input
        : []
  const input = [
    ...new Set(raw.filter((modality: unknown): modality is "text" | "image" => modality === "text" || modality === "image")),
  ]
  if (input.length === 0) input.push("text")
  return input
}

function fallbackThinking(row: OpenRouterModel) {
  const parameters = new Set(Array.isArray(row.supported_parameters) ? row.supported_parameters : [])
  const info = row.reasoning && typeof row.reasoning === "object" ? row.reasoning : undefined
  const efforts = new Set<string>()
  if (Array.isArray(info?.supported_efforts)) {
    for (const value of info.supported_efforts) {
      if (typeof value === "string" && value.length > 0) efforts.add(value)
    }
  }
  const reasoning =
    info !== undefined ||
    row.reasoning === true ||
    parameters.has("reasoning") ||
    parameters.has("include_reasoning") ||
    parameters.has("reasoning_effort")
  if (!reasoning) return { reasoning: false, thinkingLevelMap: undefined }

  const mandatory = info?.mandatory === true
  if (efforts.size === 0) {
    // Mandatory reasoning cannot be turned off; otherwise pi's default levels apply.
    return { reasoning: true, thinkingLevelMap: mandatory ? { off: null } : undefined }
  }
  const map: Record<string, string | null> = {}
  for (const level of PI_LEVELS) {
    if (level === "off") {
      if (mandatory) map[level] = null
      else if (efforts.has("none")) map[level] = "none"
      // Otherwise leave unset: pi uses its default off value ("none")
    } else {
      map[level] = efforts.has(level) ? level : null
    }
  }
  return { reasoning: true, thinkingLevelMap: map }
}

function mapModel(row: OpenRouterModel, baseUrl: string): ModelDefinition {
  const base = builtinModels().find((model) => model.id === row.id)
  const contextWindow =
    positiveNumber(row.top_provider?.context_length) ??
    positiveNumber(row.context_length) ??
    positiveNumber(base?.contextWindow) ??
    128_000
  const maxTokens =
    positiveNumber(row.top_provider?.max_completion_tokens) ??
    positiveNumber(base?.maxTokens) ??
    16_384
  const fallback = fallbackThinking(row)
  const reasoning = typeof base?.reasoning === "boolean" ? base.reasoning : fallback.reasoning
  const thinkingLevelMap =
    base?.thinkingLevelMap !== undefined ? base.thinkingLevelMap : fallback.thinkingLevelMap

  return {
    ...(base ?? {}),
    type: "chat",
    id: row.id as string,
    name: typeof row.name === "string" && row.name.length > 0 ? row.name : (base?.name ?? row.id),
    api: CHAT_API,
    baseUrl,
    provider: PROVIDER_ID,
    reasoning,
    thinkingLevelMap,
    input: inputModalities(row, base),
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: Math.trunc(contextWindow),
    maxTokens: Math.trunc(maxTokens),
    compat: { ...(base?.compat ?? {}), ...OPENROUTER_COMPAT },
  }
}

function isFreeModel(model: ModelDefinition): boolean {
  const id = model.id as string
  return (
    model.type === "chat" &&
    (id === "openrouter/free" || (id.endsWith(":free") && model.cost?.input === 0 && model.cost?.output === 0))
  )
}

function builtinFreeModels(): ModelDefinition[] {
  return builtinModels()
    .filter(isFreeModel)
    .map((model) => ({ ...model, api: CHAT_API, baseUrl: baseProvider.baseUrl, provider: PROVIDER_ID }))
}

async function fetchModels(apiKey: string, baseUrl: string, signal?: AbortSignal): Promise<ModelDefinition[]> {
  const timeout = AbortSignal.timeout(FETCH_TIMEOUT_MS)
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout
  const response = await fetch(`${baseUrl.replace(/\/+$/, "")}/models/user`, {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    signal: combined,
  })
  if (!response.ok) throw new Error(`OpenRouter model discovery failed with HTTP ${response.status}`)
  const payload = await response.json()
  const rows: OpenRouterModel[] = Array.isArray(payload?.data) ? payload.data : []
  const models = rows.filter(isFreeChatModel).map((row) => mapModel(row, baseUrl))
  if (models.length === 0) {
    throw new Error(rows.length > 0 ? `${rows.length} models returned, none free` : "empty model catalog")
  }
  return models
}

function credentialKey(credential: any): string | undefined {
  if (!credential) return undefined
  if (credential.type === "api_key") return typeof credential.key === "string" && credential.key ? credential.key : undefined
  if (credential.type === "oauth") return typeof credential.access === "string" && credential.access ? credential.access : undefined
  return undefined
}

function keyFingerprint(key: string): string {
  return createHash("sha256").update(key).digest("hex").slice(0, 16)
}

function storedModels(stored: any, key: string | undefined): ModelDefinition[] | undefined {
  if (!stored || stored.version !== STORE_VERSION || !Array.isArray(stored.models)) return undefined
  if (key && stored.keyHash !== keyFingerprint(key)) return undefined
  const supportedApis = new Set(baseProvider.chatApis ?? [])
  const models = stored.models.filter(
    (model: any) =>
      isCompleteModel(model) &&
      model.provider === PROVIDER_ID &&
      typeof model.baseUrl === "string" &&
      model.baseUrl.length > 0 &&
      typeof model.api === "string" &&
      supportedApis.has(model.api),
  )
  return models.length > 0 ? models : undefined
}

function catalogIsFresh(stored: any, key: string): boolean {
  return (
    stored?.version === STORE_VERSION &&
    typeof stored.checkedAt === "number" &&
    Date.now() - stored.checkedAt < CATALOG_TTL_MS &&
    stored.keyHash === keyFingerprint(key)
  )
}

function defaultModelId(models: ModelDefinition[]) {
  const preferred = "openrouter/free"
  return models.some((model) => model.id === preferred) ? preferred : models[0]?.id
}

export default function openRouterFreeExtension(pi: any) {
  let currentModels: ModelDefinition[] = builtinFreeModels()

  const install = async (context: any, models: ModelDefinition[]) => {
    await context.publish({ update: () => { currentModels = models } })
  }

  pi.registerProvider({
    ...baseProvider,
    getModels: () => currentModels,
    getAllModels: () => currentModels,
    getDefaultModelId: () => defaultModelId(currentModels),
    async refreshModels(context: any) {
      const key = credentialKey(context?.credential)
      const cached = storedModels(context?.stored, key)

      if (!context?.allowNetwork) {
        if (cached) await install(context, cached)
        return
      }

      if (!key) {
        if (cached) await install(context, cached)
        return
      }

      if (!context?.force && catalogIsFresh(context?.stored, key)) {
        if (cached) await install(context, cached)
        return
      }

      const baseUrl =
        typeof context?.baseUrl === "string" && context.baseUrl ? context.baseUrl : baseProvider.baseUrl
      try {
        const next = await fetchModels(key, baseUrl, context?.signal)
        if (context?.signal?.aborted) return
        await context.publish({
          persist: {
            version: STORE_VERSION,
            models: next,
            checkedAt: Date.now(),
            keyHash: keyFingerprint(key),
          },
          update: () => { currentModels = next },
        })
      } catch (error) {
        if (context?.signal?.aborted) return
        const message = error instanceof Error ? error.message : String(error)
        if (!process.stderr.isTTY) console.warn(`[openrouter-free-filter] model refresh failed: ${message}`)
        if (cached) await install(context, cached)
        throw error
      }
    },
  })
}
