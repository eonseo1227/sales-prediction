import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

// Helper: 사용자 매장 소유권 권한 검증
async function checkStoreOwnership(userIdHeader: string | null, storeId: number) {
  if (!userIdHeader) return false
  const userId = parseInt(userIdHeader, 10)
  if (isNaN(userId)) return false

  const store = await prisma.store.findUnique({
    where: { id: storeId },
  })

  return store?.userId === userId
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const storeIdStr = searchParams.get('storeId')

    if (!storeIdStr) {
      return NextResponse.json({ success: false, message: 'storeId가 필요합니다.' }, { status: 400 })
    }

    const storeId = parseInt(storeIdStr, 10)

    // 권한 검증
    const userIdHeader = request.headers.get('x-user-id')
    const isOwner = await checkStoreOwnership(userIdHeader, storeId)
    if (!isOwner) {
      return NextResponse.json({ success: false, message: '이 매장에 접근할 권한이 없습니다.' }, { status: 403 })
    }

    const merchantProducts = await prisma.merchantProduct.findMany({
      where: { storeId: storeId },
      include: {
        store: true,
      },
      orderBy: [
        { store: { name: 'asc' } },
        { merchantProductName: 'asc' },
      ],
    })

    const formattedList = merchantProducts.map((mp) => ({
      id: mp.id,
      store: mp.store.name,
      name: mp.merchantProductName,
    }))

    return NextResponse.json(formattedList)
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
