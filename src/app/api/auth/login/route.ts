import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function POST(request: Request) {
  try {
    const { email, password } = await request.json()

    // 1. 유저 조회
    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        stores: true,
      },
    })

    if (!user || user.password !== password) {
      return NextResponse.json(
        { success: false, message: '이메일 또는 비밀번호가 잘못되었습니다.' },
        { status: 401 }
      )
    }

    // 2. 로그인 성공 시 사용자 정보 반환
    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
      stores: user.stores,
    })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
