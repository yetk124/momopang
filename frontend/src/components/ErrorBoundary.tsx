// 화면 하나가 오류로 멈춰도 앱 전체가 하얗게 되지 않게 막아주는 울타리
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { track } from '../lib/analytics'
import { Button } from './ui'

interface Props {
  children: ReactNode
  /** 어느 화면인지 (GA 기록용) */
  where: string
  /** 이 값이 바뀌면 오류 상태를 풀고 다시 그려요 (예: 화면 이름, 게임 판 번호) */
  resetKey?: string | number
  /** "나가기" 버튼을 눌렀을 때 */
  onExit?: () => void
}
interface State { error: Error | null; key: Props['resetKey'] }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, key: this.props.resetKey }

  static getDerivedStateFromError(error: Error): Partial<State> { return { error } }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    // 다른 화면/다른 판으로 넘어가면 자동으로 다시 시도
    return props.resetKey !== state.key ? { error: null, key: props.resetKey } : null
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    track('app_error', { where: this.props.where, message: error.message.slice(0, 100) })
    console.error(error, info.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div role="alert" className="flex-1 grid place-items-center p-8 text-center">
        <div>
          <p className="font-round text-[24px] text-lav-500">앗, 문제가 생겼어요</p>
          <p className="mt-2 text-[14px] text-ink-soft">잠깐 오류가 났어요. 다시 시도해 주세요.</p>
          <div className="mt-5 flex flex-col gap-2">
            <Button onClick={() => this.setState({ error: null })}>다시 시도</Button>
            {this.props.onExit && <Button variant="ghost" onClick={this.props.onExit}>나가기</Button>}
          </div>
        </div>
      </div>
    )
  }
}
