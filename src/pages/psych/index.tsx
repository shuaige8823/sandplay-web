import { View, Text } from '@tarojs/components';
import ChatConsole from '@/components/chat-console';

/** 心灵树洞：纯聊天（小物件摆台已抽离为独立页面） */
const PsychPage = () => {
  return (
    <View className="flex flex-col h-full bg-[#F7F4EE]">
      <View className="flex-1 min-h-0 px-4 pt-3">
        <View className="h-[calc(100vh-240px)]">
          <ChatConsole
            endpoint="/api/course/psych"
            assistantIconColor="#E5C58E"
            welcome="嗨，我是小悟，你的心理陪伴师。这里安全、私密，没有评判，你可以慢慢说。"
            inputPlaceholder="聊聊你的心事吧…"
          />
        </View>
      </View>
      {/* 底部常驻免责（规格 5.5） */}
      <View className="shrink-0 px-6 py-2">
        <Text className="block text-[11px] leading-relaxed text-[#78716C] text-center">
          小悟不替代专业诊疗；如有危机情况，请拨当地紧急求助热线。
        </Text>
      </View>
    </View>
  );
};

export default PsychPage;
