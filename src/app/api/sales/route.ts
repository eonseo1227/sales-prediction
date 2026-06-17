import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

// Helper: YYYY-MM 형태로 time_month 테이블에서 id(YYYYMM) 찾거나 새로 생성
async function getOrCreateMonthId(dateStr: string) {
  if (!dateStr || !/^\d{4}-\d{2}$/.test(dateStr)) return null
  const [yStr, mStr] = dateStr.split('-')
  const year = parseInt(yStr, 10)
  const month = parseInt(mStr, 10)
  const monthId = year * 100 + month

  const existing = await prisma.timeMonth.findUnique({
    where: { id: monthId },
  })

  if (existing) {
    return existing.id
  }

  const newMonth = await prisma.timeMonth.create({
    data: {
      id: monthId,
      year,
      month,
      monthLabel: dateStr,
    },
  })
  return newMonth.id
}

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

// 1. 판매 목록 조회 (GET)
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

    const whereClause: any = {
      merchantProduct: {
        storeId: storeId,
      }
    }

    if (monthIdStr) {
      const monthId = parseInt(monthIdStr, 10)
      if (!isNaN(monthId)) {
        whereClause.monthId = monthId
      }
    }

    const sales = await prisma.sale.findMany({
      where: whereClause,
      include: {
        merchantProduct: {
          include: {
            store: true,
          },
        },
        timeMonth: true,
      },
      orderBy: [
        { timeMonth: { year: 'desc' } },
        { timeMonth: { month: 'desc' } },
        { id: 'desc' },
      ],
    })

    const formattedSales = sales.map((s) => ({
      id: s.id,
      date: s.timeMonth.monthLabel,
      store: s.merchantProduct.store.name,
      item: s.merchantProduct.merchantProductName,
      product_id: s.merchantProduct.id,
      qty: s.qty,
      price: s.unitPrice,
      revenue: s.revenue,
    }))

    return NextResponse.json(formattedSales)
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

// 2. 판매 데이터 CRUD & 업로드 (POST)
export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { mode, id, product_id, date, qty, price, csvData, storeId } = body

    // 1) 스토어 ID 및 유저 검증
    const targetStoreId = storeId ? parseInt(storeId, 10) : null
    let activeStoreId = targetStoreId

    if (mode === 'INSERT' || mode === 'UPDATE') {
      if (!product_id) {
        return NextResponse.json({ success: false, message: '상품 ID가 필요합니다.' }, { status: 400 })
      }
      const mProd = await prisma.merchantProduct.findUnique({
        where: { id: parseInt(product_id, 10) },
      })
      if (!mProd) {
        return NextResponse.json({ success: false, message: '존재하지 않는 점포 상품입니다.' }, { status: 400 })
      }
      activeStoreId = mProd.storeId
    } else if (mode === 'DELETE') {
      if (!id) {
        return NextResponse.json({ success: false, message: '판매 기록 ID가 필요합니다.' }, { status: 400 })
      }
      const sale = await prisma.sale.findUnique({
        where: { id: parseInt(id, 10) },
        include: { merchantProduct: true },
      })
      if (!sale) {
        return NextResponse.json({ success: false, message: '존재하지 않는 판매 기록입니다.' }, { status: 400 })
      }
      activeStoreId = sale.merchantProduct.storeId
    }

    if (!activeStoreId) {
      return NextResponse.json({ success: false, message: '유효한 매장 정보가 식별되지 않았습니다.' }, { status: 400 })
    }

    // 권한 검증
    const userIdHeader = request.headers.get('x-user-id')
    const isOwner = await checkStoreOwnership(userIdHeader, activeStoreId)
    if (!isOwner) {
      return NextResponse.json({ success: false, message: '이 매장에 접근할 권한이 없습니다.' }, { status: 403 })
    }

    // CSV 파일 일괄 업로드 모드
    if (mode === 'UPLOAD_CSV' && csvData) {
      const lines = csvData.trim().split('\n')
      let count = 0

      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim()
        if (!line) continue
        
        const parts = line.split(',')
        if (parts.length < 4) {
          return NextResponse.json({ success: false, message: `${i + 1}번째 라인: 필드가 누락되었습니다.` }, { status: 400 })
        }

        const [dateVal, productNameRaw, qtyStr, priceStr] = parts
        const productName = productNameRaw.trim()
        const parsedQty = parseInt(qtyStr.trim(), 10)
        const parsedPrice = parseInt(priceStr.trim(), 10)

        // 검증 1: 날짜 포맷
        if (!dateVal || !/^\d{4}-\d{2}$/.test(dateVal.trim())) {
          return NextResponse.json({ success: false, message: `${i + 1}번째 라인: 날짜 형식이 잘못되었습니다 (YYYY-MM).` }, { status: 400 })
        }

        // 검증 2: 수량, 단가 정수 & 양수 여부
        if (isNaN(parsedQty) || parsedQty <= 0 || isNaN(parsedPrice) || parsedPrice <= 0) {
          return NextResponse.json({ success: false, message: `${i + 1}번째 라인: 수량 또는 단가는 양의 정수여야 합니다.` }, { status: 400 })
        }

        const monthId = await getOrCreateMonthId(dateVal.trim())
        if (!monthId) {
          return NextResponse.json({ success: false, message: `${i + 1}번째 라인: 시간 정보를 생성할 수 없습니다.` }, { status: 400 })
        }

        // 매장 상품 조회
        let mProduct = await prisma.merchantProduct.findFirst({
          where: {
            storeId: activeStoreId,
            merchantProductName: productName,
          },
        })

        if (!mProduct) {
          // 표준 상품 매핑 시도
          const stdProduct = await prisma.product.findFirst({
            where: {
              name: {
                contains: productName.substring(0, 2),
              },
            },
          })

          // 피드백 반영: 표준 상품 매핑 실패 시 에러 반환 및 중단
          if (!stdProduct) {
            return NextResponse.json({ 
              success: false, 
              message: `업로드 실패: '${productName}'에 매핑할 수 있는 표준 상품 정보가 존재하지 않습니다.` 
            }, { status: 400 })
          }

          mProduct = await prisma.merchantProduct.create({
            data: {
              storeId: activeStoreId,
              productId: stdProduct.id,
              merchantProductName: productName,
            },
          })
        }

        // 판매 내역 중복 여부 확인
        const existingSale = await prisma.sale.findFirst({
          where: {
            merchantProductId: mProduct.id,
            monthId,
          },
        })

        if (existingSale) {
          await prisma.sale.update({
            where: { id: existingSale.id },
            data: {
              qty: parsedQty,
              unitPrice: parsedPrice,
              revenue: parsedQty * parsedPrice,
            },
          })
        } else {
          await prisma.sale.create({
            data: {
              merchantProductId: mProduct.id,
              monthId,
              qty: parsedQty,
              unitPrice: parsedPrice,
              revenue: parsedQty * parsedPrice,
            },
          })
        }
        count++
      }

      return NextResponse.json({ success: true, count, message: `${count}건의 판매 데이터가 업로드되었습니다.` })
    }

    // 단일 행 삭제
    if (mode === 'DELETE') {
      await prisma.sale.delete({
        where: { id: parseInt(id, 10) },
      })
      return NextResponse.json({ status: 'success' })
    }

    // 단일 데이터 등록/수정 검증 공통
    const parsedQty = parseInt(qty, 10)
    const parsedPrice = parseInt(price, 10)

    if (!date || !/^\d{4}-\d{2}$/.test(date)) {
      return NextResponse.json({ success: false, message: '날짜 형식이 잘못되었습니다 (YYYY-MM).' }, { status: 400 })
    }

    if (isNaN(parsedQty) || parsedQty <= 0 || isNaN(parsedPrice) || parsedPrice <= 0) {
      return NextResponse.json({ success: false, message: '수량과 단가는 양의 정수여야 합니다.' }, { status: 400 })
    }

    const monthId = await getOrCreateMonthId(date)
    if (!monthId) {
      return NextResponse.json({ success: false, message: '시간 정보를 생성할 수 없습니다.' }, { status: 400 })
    }

    // 단일 행 생성 (INSERT)
    if (mode === 'INSERT') {
      await prisma.sale.create({
        data: {
          merchantProductId: parseInt(product_id, 10),
          monthId,
          qty: parsedQty,
          unitPrice: parsedPrice,
          revenue: parsedQty * parsedPrice,
        },
      })
      return NextResponse.json({ status: 'success' })
    }

    // 단일 행 수정 (UPDATE)
    if (mode === 'UPDATE') {
      await prisma.sale.update({
        where: { id: parseInt(id, 10) },
        data: {
          merchantProductId: parseInt(product_id, 10),
          monthId,
          qty: parsedQty,
          unitPrice: parsedPrice,
          revenue: parsedQty * parsedPrice,
        },
      })
      return NextResponse.json({ status: 'success' })
    }

    return NextResponse.json({ success: false, message: '알 수 없는 mode입니다.' }, { status: 400 })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
