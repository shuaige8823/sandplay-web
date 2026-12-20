/**
 * 跨端「打开资源」工具：图片预览 / 文档下载打开（微信/抖音小程序 + H5）。
 * 解决小程序端 window.open 无效、openDocument 缺少 fileType、下载域名未配置等打不开问题。
 */
import Taro from '@tarojs/taro'
import { Network } from '@/network'

export interface ResLike {
  title?: string
  url?: string
  kind?: string
}

/** openDocument 支持的文档扩展名（微信官方：doc/docx/xls/xlsx/ppt/pptx/pdf） */
const DOC_FILE_TYPES = ['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'pdf']

/** 根据文件标题推断 openDocument fileType，无法推断返回 undefined（让微信自动判断） */
export function guessDocFileType(title?: string): string | undefined {
  if (!title) return undefined
  const ext = (title.split('.').pop() || '').toLowerCase()
  return DOC_FILE_TYPES.includes(ext) ? ext : undefined
}

/** 是否处于小程序环境（微信/抖音） */
export function isMiniAppEnv(): boolean {
  const env = Taro.getEnv()
  return env === Taro.ENV_TYPE.WEAPP || env === Taro.ENV_TYPE.TT
}

/** 小程序端：下载文档并调用 openDocument 打开 */
export async function openMiniDoc(url: string, title?: string): Promise<void> {
  Taro.showLoading({ title: '下载中...' })
  try {
    const res = await Network.downloadFile({ url })
    console.log('[doc] downloadFile res =', res)
    await Taro.openDocument({
      filePath: res.tempFilePath,
      showMenu: true,
      fileType: guessDocFileType(title) as
        | 'doc'
        | 'docx'
        | 'xls'
        | 'xlsx'
        | 'ppt'
        | 'pptx'
        | 'pdf'
        | undefined,
      fail: (e) => {
        console.error('[doc] openDocument 失败', e)
        Taro.showToast({ title: '该格式暂不支持直接打开，可下载后使用其他软件查看', icon: 'none' })
      },
    })
  } catch (err) {
    console.error('[doc] 下载文档失败', err)
    const msg = String((err as { errMsg?: string; message?: string })?.errMsg || (err as { message?: string })?.message || '')
    if (msg.includes('domain') || msg.includes('url not in')) {
      Taro.showToast({ title: '下载域名未配置，请在微信公众平台添加 downloadFile 合法域名', icon: 'none', duration: 3000 })
    } else {
      Taro.showToast({ title: '下载失败，请重试', icon: 'none' })
    }
  } finally {
    Taro.hideLoading()
  }
}

/** 打开外链：H5 新窗口打开；小程序因 web-view 受限，复制链接供浏览器/微信内打开 */
export async function openLink(res?: ResLike): Promise<void> {
  const url = res?.url
  if (!url) {
    Taro.showToast({ title: '链接无效', icon: 'none' })
    return
  }
  if (isMiniAppEnv()) {
    try {
      await Taro.setClipboardData({ data: url })
      Taro.showToast({ title: '链接已复制，可在浏览器或微信中打开', icon: 'none', duration: 2600 })
    } catch (err) {
      console.error('[link] 复制链接失败', err)
      Taro.showToast({ title: '复制失败，请稍后重试', icon: 'none' })
    }
    return
  }
  window.open(url, '_blank')
}

/** 通用打开资源：链接 → 外链；图片 → 预览；文档 → 小程序下载打开 / H5 新窗口 */
export async function openResource(res?: ResLike): Promise<void> {
  const url = res?.url
  if (!url) {
    Taro.showToast({ title: '资源地址无效', icon: 'none' })
    return
  }
  if (res?.kind === 'link') {
    await openLink(res)
    return
  }
  if (isMiniAppEnv()) {
    if (res?.kind === 'image') {
      Taro.previewImage({ current: url, urls: [url] })
    } else {
      await openMiniDoc(url, res?.title)
    }
  } else {
    window.open(url, '_blank')
  }
}