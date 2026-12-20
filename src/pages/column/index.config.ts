export default typeof definePageConfig === 'function'
  ? definePageConfig({ navigationBarTitleText: '栏目详情' })
  : { navigationBarTitleText: '栏目详情' }