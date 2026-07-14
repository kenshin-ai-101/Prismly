/**
 * [INPUT]: 依赖 auth.getToken / clearAuth
 * [OUTPUT]: 对外提供 apiRequest、uploadFormToCos、ApiError
 * [POS]: services 层 HTTP 基座；网络失败与 100104 统一收成 ApiError，避免业务层掉进泛化文案
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { clearAuth, getToken } from '@/services/auth';

const API_PREFIX = '/api';
const AUTH_EXPIRED_CODE = 100104;

export interface ApiEnvelope<T> {
  code: number;
  msg: string;
  data: T;
}

export class ApiError extends Error {
  code: number;
  data: unknown;

  constructor(message: string, code = -1, data: unknown = null) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.data = data;
  }
}

function buildHeaders(jsonBody?: Record<string, unknown> | object): HeadersInit {
  const headers: Record<string, string> = {
    lang: 'zh-CN',
  };
  if (jsonBody !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

function throwAuthExpired(msg?: string): never {
  clearAuth();
  throw new ApiError(msg || '未登录或登录已过期', AUTH_EXPIRED_CODE);
}

export async function apiRequest<T>(
  path: string,
  init: Omit<RequestInit, 'body'> & { jsonBody?: Record<string, unknown> | object } = {},
): Promise<ApiEnvelope<T>> {
  const { jsonBody, headers: extraHeaders, ...rest } = init;

  let res: Response;
  try {
    res = await fetch(`${API_PREFIX}${path}`, {
      ...rest,
      headers: {
        ...buildHeaders(jsonBody),
        ...(extraHeaders ?? {}),
      },
      body: jsonBody === undefined ? undefined : JSON.stringify(jsonBody),
    });
  } catch {
    throw new ApiError(
      '网络异常，请确认已运行 npm run dev 与 npm run dev:server',
      -1,
    );
  }

  let json: ApiEnvelope<T>;
  try {
    json = (await res.json()) as ApiEnvelope<T>;
  } catch {
    if (res.status >= 500) {
      throw new ApiError('后端服务不可用，请确认已运行 npm run dev:server', res.status);
    }
    if (res.status === 401) throwAuthExpired();
    throw new ApiError('请求失败', res.status);
  }

  if (json.code === AUTH_EXPIRED_CODE || res.status === 401) {
    throwAuthExpired(json.msg);
  }

  if (json.code !== 200) {
    throw new ApiError(json.msg || '请求失败', json.code, json.data);
  }

  if (json.data == null) {
    throw new ApiError(json.msg || '请求失败', json.code, json.data);
  }

  return json;
}

/** COS 直传：独立 axios 实例等价物，用 XHR 支持上传进度 */
export function uploadFormToCos(
  host: string,
  formData: FormData,
  options?: { signal?: AbortSignal; onProgress?: (percent: number) => void },
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', host);

    if (options?.signal) {
      if (options.signal.aborted) {
        reject(new DOMException('Aborted', 'AbortError'));
        return;
      }
      options.signal.addEventListener('abort', () => xhr.abort(), { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable || !options?.onProgress) return;
      options.onProgress(Math.round((event.loaded / event.total) * 100));
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
        return;
      }
      reject(new ApiError(`COS 上传失败（${xhr.status}）`, xhr.status));
    };

    xhr.onerror = () => reject(new ApiError('COS 上传网络错误'));
    xhr.onabort = () => reject(new DOMException('Aborted', 'AbortError'));

    xhr.send(formData);
  });
}
