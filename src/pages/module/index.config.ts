export default typeof definePageConfig === 'function'
  ? definePageConfig({
      navigationBarTitleText: '专属模块',
      navigationBarBackgroundColor: '#14532D',
      navigationBarTextStyle: 'white',
    })
  : { navigationBarTitleText: '专属模块' }