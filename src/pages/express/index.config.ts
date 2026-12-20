export default typeof definePageConfig === 'function'
  ? definePageConfig({ navigationBarTitleText: '快递查询' })
  : { navigationBarTitleText: '快递查询' }