import Taro from '@tarojs/taro'

const TOKEN_KEY = 'zhixing_auth_token'
const IDENTITY_KEY = 'zhixing_auth_identity'
const ADMIN_TOKEN_KEY = 'zhixing_admin_token'

/** 登录用户：姓名 + 多身份集合（一人可同时拥有多个身份） */
export interface StoredIdentity {
  name: string
  identities: string[]
}

/** 读取本地会话 token */
export function getToken(): string {
  return Taro.getStorageSync(TOKEN_KEY) || ''
}

/** 读取本地用户信息 */
export function getStoredIdentity(): StoredIdentity | null {
  const raw = Taro.getStorageSync(IDENTITY_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as StoredIdentity
  } catch {
    return null
  }
}

/** 保存登录态 */
export function saveAuth(token: string, identity: StoredIdentity) {
  Taro.setStorageSync(TOKEN_KEY, token)
  Taro.setStorageSync(IDENTITY_KEY, JSON.stringify(identity))
}

/** 清除登录态（退出/切换账号） */
export function clearAuth() {
  Taro.removeStorageSync(TOKEN_KEY)
  Taro.removeStorageSync(IDENTITY_KEY)
}

/** 是否为已登录状态 */
export function isLoggedIn(): boolean {
  return !!getToken()
}

/** 读取管理员 token */
export function getAdminToken(): string {
  return Taro.getStorageSync(ADMIN_TOKEN_KEY) || ''
}

/** 保存管理员 token */
export function saveAdminToken(token: string) {
  Taro.setStorageSync(ADMIN_TOKEN_KEY, token)
}

/** 清除管理员 token */
export function clearAdminToken() {
  Taro.removeStorageSync(ADMIN_TOKEN_KEY)
}