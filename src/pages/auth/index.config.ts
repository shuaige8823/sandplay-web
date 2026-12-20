export default typeof definePageConfig === 'function'
  ? definePageConfig({ navigationBarTitleText: '身份验证' })
  : { navigationBarTitleText: '身份验证' }