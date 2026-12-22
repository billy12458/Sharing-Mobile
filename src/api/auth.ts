import api from './client'

interface ApiResponse<T> {
  status: number
  msg: string | string[]
  data: T
}

export interface LoginPayload {
  userName: string
  password: string
  code: string
}

export async function getCaptcha(): Promise<string> {
  const response = await api.get<string>('/captcha/getImage')
  return response.data
}

export async function login(payload: LoginPayload) {
  const response = await api.post<ApiResponse<null>>(
    '/login',
    payload,
  )

  return response.data
}

export interface RegisterPayload {
  userName: string
  password: string
  email: string
  phone: string
}

export interface RegisterResult {
  userName?: string
  userId?: string
  startTime?: string
}

export async function sendRegisterEmailCode(email: string, turnstileToken: string) {
  const response = await api.post<ApiResponse<null>>(
    '/forget/register',
    { email, turnstileToken },
  )

  return response.data
}

export async function register(
  payload: RegisterPayload,
  code: string,
) {
  const response = await api.post<ApiResponse<RegisterResult>>(
    `/register?code=${encodeURIComponent(code)}`,
    payload,
  )

  return response.data
}
