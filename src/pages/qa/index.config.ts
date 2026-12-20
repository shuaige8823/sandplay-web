export default typeof definePageConfig === 'function'
  ? definePageConfig({
      navigationBarTitleText: '课程资讯',
      navigationBarBackgroundColor: '#14532D',
      navigationBarTextStyle: 'white',
    })
  : { navigationBarTitleText: '课程答疑' }