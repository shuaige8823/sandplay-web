export default typeof definePageConfig === 'function'
  ? definePageConfig({
      navigationBarTitleText: '小物件摆台',
      navigationStyle: 'custom',
      backgroundColor: '#EFE7DA',
    })
  : {
      navigationBarTitleText: '小物件摆台',
      navigationStyle: 'custom',
      backgroundColor: '#EFE7DA',
    }