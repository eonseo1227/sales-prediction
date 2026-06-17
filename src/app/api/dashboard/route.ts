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
    const monthIdStr = searchParams.get('monthId')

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

    // A. 월별 매출 합계 (byMonth)
    const monthlySales = await prisma.sale.groupBy({
      by: ['monthId'],
      where: {
        merchantProduct: {
          storeId: storeId,
        },
      },
      _sum: {
        revenue: true,
      },
      orderBy: {
        monthId: 'asc',
      },
    })

    // 월별 라벨 매핑을 위한 연월 데이터 조회
    const months = await prisma.timeMonth.findMany()
    const monthLabelMap: Record<number, string> = {}
    months.forEach((m) => {
      monthLabelMap[m.id] = m.monthLabel
    })

    const byMonth = monthlySales.map((ms) => ({
      monthId: ms.monthId,
      label: monthLabelMap[ms.monthId] || String(ms.monthId),
      revenue: ms._sum.revenue || 0,
    }))

    // B. 품목별 판매 수량 집계 (byItem)
    const itemSales = await prisma.sale.groupBy({
      by: ['merchantProductId'],
      where: {
        merchantProduct: {
          storeId: storeId,
        },
      },
      _sum: {
        qty: true,
      },
    })

    const merchantProducts = await prisma.merchantProduct.findMany({
      where: { storeId: storeId },
    })

    const productMap: Record<number, string> = {}
    merchantProducts.forEach((mp) => {
      productMap[mp.id] = mp.merchantProductName
    })

    const byItem = itemSales.map((is) => ({
      name: productMap[is.merchantProductId] || '미확인 상품',
      qty: is._sum.qty || 0,
    }))

    // C. 특정 월 베스트 5 상품 조회 (best5)
    // monthId 파라미터가 없으면 가장 최신 월 찾기
    let targetMonthId = monthIdStr ? parseInt(monthIdStr, 10) : null
    if (!targetMonthId) {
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
      if (latestSale) {
        targetMonthId = latestSale.monthId
      }
    }

    let best5: any[] = []
    if (targetMonthId) {
      const salesInMonth = await prisma.sale.findMany({
        where: {
          monthId: targetMonthId,
          merchantProduct: {
            storeId: storeId,
          },
        },
        include: {
          merchantProduct: true,
        },
        orderBy: {
          revenue: 'desc',
        },
        take: 5,
      })

      best5 = salesInMonth.map((s) => ({
        name: s.merchantProduct.merchantProductName,
        revenue: s.revenue,
        qty: s.qty,
      }))
    }

    // D. 핵심 통계 요약 (Stats)
    const totalSalesAgg = await prisma.sale.aggregate({
      where: {
        merchantProduct: {
          storeId: storeId,
        },
      },
      _sum: {
        revenue: true,
        qty: true,
      },
      _avg: {
        unitPrice: true,
      },
      _count: {
        id: true,
      },
    })

    const stats = {
      totalRevenue: totalSalesAgg._sum.revenue || 0,
      totalQty: totalSalesAgg._sum.qty || 0,
      avgUnitPrice: Math.round(totalSalesAgg._avg.unitPrice || 0),
      transactionCount: totalSalesAgg._count.id || 0,
      targetMonthLabel: targetMonthId ? monthLabelMap[targetMonthId] || String(targetMonthId) : '-',
    }

    return NextResponse.json({
      byMonth,
      byItem,
      best5,
      stats,
    })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
