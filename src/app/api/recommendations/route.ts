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

    // 대형마트 매핑 테이블에 없는 표준 상품 중에서 해당 가게가 판매 중인 상품 조회
    const recommendedProducts = await prisma.merchantProduct.findMany({
      where: {
        storeId: storeId,
        product: {
          largeMartMaps: {
            none: {}, // 매핑 테이블에 존재하지 않는 것만 (NOT EXISTS 효과)
          },
        },
      },
      include: {
        product: true,
      },
      orderBy: [
        { product: { standardCategory: 'asc' } },
        { merchantProductName: 'asc' },
      ],
    })

    const result = recommendedProducts.map((rp) => ({
      name: rp.merchantProductName,
      category: rp.product.standardCategory,
    }))

    return NextResponse.json(result)
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
