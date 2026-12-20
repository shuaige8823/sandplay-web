export default typeof definePageConfig === 'function'
  ? definePageConfig({
      navigationBarTitleText: '心理聊天',
      navigationBarBackgroundColor: '#14532D',
      navigationBarTextStyle: 'white',
    })
  : { navigationBarTitleText: '心理聊天' }