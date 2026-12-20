import { useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, Textarea, Image } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { Network } from '@/network';
import { Button } from '@/components/ui/button';
import { useKeyboardOffset } from '@/lib/hooks/use-keyboard-offset';
import { Sparkles, Send, Headset } from 'lucide-react-taro';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface ChatConsoleProps {
  endpoint: string;
  welcome?: string;
  inputPlaceholder?: string;
  /** 顶部欢迎横幅（小物件形象图等） */
  bannerImage?: string;
  /** 助手头像图标颜色（区分答疑/心理） */
  assistantIconColor?: string;
  /** 兜底转人工入口：按钮文案（如「联系班主任 / 教务顾问」），缺省不展示 */
  humanTitle?: string;
  /** 转人工弹窗中展示的对接信息 */
  humanContact?: string;
}

const DEFAULT_WELCOME = '你好，我是晓悟见心理的课程助教，关于课程路径、报名与学习安排，都可以问我。';

const ChatConsole = ({
  endpoint,
  welcome = DEFAULT_WELCOME,
  inputPlaceholder = '请输入你的问题…',
  bannerImage,
  assistantIconColor = '#C8922B',
  humanTitle,
  humanContact,
}: ChatConsoleProps) => {
  const [messages, setMessages] = useState<ChatMessage[]>([{ role: 'assistant', content: welcome }]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const scrollViewRef = useRef<any>(null);
  const keyboardOffset = useKeyboardOffset();

  const scrollToBottom = () => {
    setTimeout(() => {
      scrollViewRef.current?.scrollIntoView?.(true);
    }, 60);
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, sending]);

  const sendMessage = async () => {
    const content = input.trim();
    if (!content || sending) return;

    const nextMessages: ChatMessage[] = [...messages, { role: 'user', content }];
    setMessages(nextMessages);
    setInput('');
    setSending(true);

    try {
      const res = await Network.request({
        url: endpoint,
        method: 'POST',
        data: { messages: nextMessages },
      });
      console.log('[chat] response', res.data);
      const answer = (res.data as any)?.data?.answer;
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: answer || '抱歉，我暂时无法回答，请稍后再试。' },
      ]);
    } catch (err) {
      console.error('[chat] 请求失败', err);
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: '网络开小差了，请稍后重试。' },
      ]);
    } finally {
      setSending(false);
    }
  };

  const askHuman = () => {
    Taro.showModal({
      title: humanTitle || '转人工',
      content: humanContact || '请联系班主任或教务顾问，我们会尽快为你处理。',
      showCancel: false,
      confirmText: '知道了',
    });
  };

  return (
    <View
      className="flex flex-col h-full bg-[#F7F4EE]"
      style={{ paddingBottom: keyboardOffset }}
    >
      {/* 消息列表 */}
      <ScrollView scrollY className="flex-1" scrollIntoView={messages.length > 0 ? 'msg-bottom' : undefined}>
        <View className="px-4 py-5">
          {/* 顶部欢迎横幅：小物件形象图 */}
          {bannerImage && (
            <View className="mb-5 w-full rounded-3xl overflow-hidden shadow-sm">
              <Image src={bannerImage} mode="aspectFill" className="w-full h-40" style={{ backgroundColor: 'transparent', display: 'block' }} />
            </View>
          )}
          {messages.map((msg, i) => {
            const isUser = msg.role === 'user';
            return (
              <View key={i} className={`flex flex-row mb-4 ${isUser ? 'justify-end' : 'justify-start'}`}>
                {!isUser && (
                  <View className="w-8 h-8 rounded-full bg-[#14532D] flex items-center justify-center mr-3 mt-1 shrink-0">
                    <Sparkles size={14} color={assistantIconColor} />
                  </View>
                )}
                <View
                  className={`max-w-[78%] rounded-2xl px-4 py-3 ${
                    isUser
                      ? 'bg-[#14532D] rounded-br-md'
                      : 'bg-white border border-[#E7E2D8] rounded-bl-md'
                  }`}
                >
                  <Text
                    className={`block text-sm leading-relaxed ${
                      isUser ? 'text-white' : 'text-[#1C1917]'
                    }`}
                  >
                    {msg.content}
                  </Text>
                </View>
              </View>
            );
          })}

          {sending && (
            <View className="flex flex-row justify-start mb-4">
              <View className="w-8 h-8 rounded-full bg-[#14532D] flex items-center justify-center mr-3 mt-1 shrink-0">
                <Sparkles size={14} color={assistantIconColor} />
              </View>
              <View className="max-w-[78%] rounded-2xl px-4 py-3 bg-white border border-[#E7E2D8] rounded-bl-md">
                <Text className="block text-sm text-[#78716C]">思考中…</Text>
              </View>
            </View>
          )}

          {/* 兜底转人工入口 */}
          {humanTitle && (
            <View className="mt-2 rounded-2xl border border-dashed border-[#D8CCB8] bg-[#FDF8F0] px-4 py-3">
              <Text className="block text-xs leading-relaxed text-[#8A6D3B]">
                智能体答不上来的问题，会转给班主任 / 教务顾问人工对接。
              </Text>
              <View
                className="mt-2 rounded-lg bg-[#14532D] px-4 py-2 flex flex-row items-center justify-center"
                onClick={askHuman}
              >
                <Headset size={14} color="#E5C58E" />
                <Text className="block text-xs font-medium text-white ml-2">
                  {humanTitle}
                </Text>
              </View>
            </View>
          )}

          <View id="msg-bottom" className="h-2" />
        </View>
      </ScrollView>

      {/* 底部输入区 */}
      <View
        className="px-4 py-3 bg-white border-t border-[#E7E2D8]"
        style={{ display: 'flex', flexDirection: 'row', alignItems: 'flex-end', gap: '10px' }}
      >
        <View className="flex-1 bg-[#F7F4EE] rounded-2xl border border-[#E7E2D8] px-4 py-3">
          <Textarea
            style={{ width: '100%', minHeight: '24px', fontSize: '14px', backgroundColor: 'transparent' }}
            value={input}
            onInput={(e) => setInput(e.detail.value)}
            placeholder={inputPlaceholder}
            autoHeight
            maxlength={2000}
            disabled={sending}
          />
        </View>
        <View style={{ flexShrink: 0 }}>
          <Button
            size="icon"
            disabled={!input.trim() || sending}
            onClick={sendMessage}
            className="rounded-2xl bg-[#14532D] border-0"
          >
            <Send size={18} color="#FFFFFF" />
          </Button>
        </View>
      </View>
    </View>
  );
};

export default ChatConsole;