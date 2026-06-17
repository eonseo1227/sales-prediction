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

// POST `/api/predictions/generate`: 예측 데이터를 동적으로 계산하고 predictions 테이블에 영구 저장
export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { storeId: storeIdStr, targetMonthId: targetMonthIdStr } = body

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

    // A. 기준 월(최근 판매 기록이 있는 마지막 월) 찾기
    const latestSale = await prisma.sale.findFirst({
      where: {
        merchantProduct: {
          storeId: storeId,
        },
      },
      orderBy: {
        monthId: 'desc',
      },
    })

    if (!latestSale) {
      return NextResponse.json({ success: false, message: '판매 기록이 없어 예측을 생성할 수 없습니다.' }, { status: 400 })
    }

    const currentMonthId = latestSale.monthId

    // 예측 대상 월 결정
    let targetMonthId = targetMonthIdStr ? parseInt(targetMonthIdStr, 10) : null
    if (!targetMonthId) {
      let targetYear = Math.floor(currentMonthId / 100)
      let targetMonth = (currentMonthId % 100) + 1
      if (targetMonth > 12) {
        targetMonth = 1
        targetYear += 1
      }
      targetMonthId = targetYear * 100 + targetMonth
    }

    // B. 매장의 각 상품별로 최근 3개 판매 기록 조회 (최신순 3개)
    const merchantProducts = await prisma.merchantProduct.findMany({
      where: { storeId: storeId },
      include: {
        sales: {
          orderBy: {
            monthId: 'desc',
          },
          take: 3,
        },
      },
    })

    let count = 0
    for (const mp of merchantProducts) {
      const saleCount = mp.sales.length
      if (saleCount === 0) continue

      let totalQty = 0
      let totalRevenue = 0

      mp.sales.forEach((s) => {
        totalQty += s.qty
        totalRevenue += s.revenue
      })

      // 동적 N개 평균 계산
      const avgQty = Math.round((totalQty / saleCount) * 10) / 10
      const avgRevenue = Math.round(totalRevenue / saleCount)

      // 1) QTY 저장
      const existingPredQty = await prisma.prediction.findFirst({
        where: {
          storeId: storeId,
          productId: mp.productId,
          monthId: targetMonthId,
          target: 'QTY',
        },
      })

      if (existingPredQty) {
        await prisma.prediction.update({
          where: { id: existingPredQty.id },
          data: {
            predictedValue: avgQty,
            generatedAt: new Date(),
          },
        })
      } else {
        await prisma.prediction.create({
          data: {
            storeId: storeId,
            productId: mp.productId,
            monthId: targetMonthId,
            target: 'QTY',
            predictedValue: avgQty,
          },
        })
      }

      // 2) REVENUE 저장
      const existingPredRev = await prisma.prediction.findFirst({
        where: {
          storeId: storeId,
          productId: mp.productId,
          monthId: targetMonthId,
          target: 'REVENUE',
        },
      })

      if (existingPredRev) {
        await prisma.prediction.update({
          where: { id: existingPredRev.id },
          data: {
            predictedValue: avgRevenue,
            generatedAt: new Date(),
          },
        })
      } else {
        await prisma.prediction.create({
          data: {
            storeId: storeId,
            productId: mp.productId,
            monthId: targetMonthId,
            target: 'REVENUE',
            predictedValue: avgRevenue,
          },
        })
      }
      count++
    }

    return NextResponse.json({
      success: true,
      message: `총 ${count}개 품목의 다음 달 예측 데이터가 저장(업데이트)되었습니다.`,
    })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
