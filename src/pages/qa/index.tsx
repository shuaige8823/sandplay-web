import { useEffect } from 'react';
import { View } from '@tarojs/components';
import Taro from '@tarojs/taro';
import ChatConsole from '@/components/chat-console';

/** 课程资讯：智能体问答（知识库优先命中，未命中 LLM 作答，兜底转人工） */
const QaPage = () => {
  useEffect(() => {
    Taro.setNavigationBarTitle({ title: '课程资讯' });
  }, []);

  return (
    <View className="h-full">
      <ChatConsole
        endpoint="/api/course/qa"
        welcome="你好，我是晓悟见心理的课程助教。关于课程路径、报名方式、学习安排、证书与快递的问题，都可以问我；复杂问题会转给班主任 / 教务顾问人工对接。"
        inputPlaceholder="请输入课程 / 报名相关问题…"
        humanTitle="联系班主任 / 教务顾问"
        humanContact="关于课程、报名、证书等问题，请直接联系你的班主任或教务顾问；紧急事务可拨打教务热线（由后台在群内公布）。"
      />
    </View>
  );
};

export default QaPage;
