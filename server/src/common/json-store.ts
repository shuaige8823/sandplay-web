import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

/**
 * 轻量 JSON 文件持久化存储
 * 用于落地身份口令、快递订单等管理数据，重启不丢失。
 * 文件路径相对于 server 进程工作目录（server/）。
 */
export class JsonStore<T extends object> {
  private readonly file: string

  constructor(relPath: string, private readonly defaults: () => T) {
    this.file = join(process.cwd(), relPath)
    if (!existsSync(this.file)) {
      mkdirSync(dirname(this.file), { recursive: true })
      writeFileSync(this.file, JSON.stringify(defaults(), null, 2), 'utf-8')
    }
  }

  /** 读取数据（文件不存在或损坏时回退默认值） */
  read(): T {
    try {
      const parsed = JSON.parse(readFileSync(this.file, 'utf-8')) as T
      if (Array.isArray(parsed)) return parsed
      return { ...this.defaults(), ...parsed }
    } catch {
      return this.defaults()
    }
  }

  /** 覆盖写入 */
  write(data: T): void {
    writeFileSync(this.file, JSON.stringify(data, null, 2), 'utf-8')
  }
}