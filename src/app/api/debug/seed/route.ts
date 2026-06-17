import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET() {
  try {
    // 기존 데이터 초기화 (외래키 제약조건 삭제 순서 고려)
    await prisma.prediction.deleteMany()
    await prisma.sale.deleteMany()
    await prisma.merchantProduct.deleteMany()
    await prisma.productLargeMartMap.deleteMany()
    await prisma.largeMartProduct.deleteMany()
    await prisma.product.deleteMany()
    await prisma.store.deleteMany()
    await prisma.user.deleteMany()
    await prisma.timeMonth.deleteMany()

    // 1. 사용자 생성
    const user = await prisma.user.create({
      data: {
        email: 'merchant@example.com',
        password: 'password123', // 평문 패스워드 검증용
        name: '김사장',
      },
    })

    // 2. 매장 생성
    const store = await prisma.store.create({
      data: {
        name: '망원시장 대박상회',
        userId: user.id,
      },
    })

    // 3. 표준 상품 생성
    const standardProducts = [
      { id: 1, name: '친환경 부사 사과 1kg', standardCategory: '과일' },
      { id: 2, name: '신고 배 3입', standardCategory: '과일' },
      { id: 3, name: '씨없는 칠레산 청포도 500g', standardCategory: '과일' },
      { id: 4, name: '신선 햇양파망 1.5kg', standardCategory: '야채' },
      { id: 5, name: '세척 대파 한단', standardCategory: '야채' },
      { id: 6, name: '의성 한지형 육쪽마늘 500g', standardCategory: '야채' },
    ]

    for (const p of standardProducts) {
      await prisma.product.create({ data: p })
    }

    // 4. 대형마트 상품 생성
    const largeMartProducts = [
      { id: 1, name: '대형마트 PB 사과 1.2kg', category: '과일' },
      { id: 2, name: '마트 엄선 신고 배', category: '과일' },
      { id: 3, name: '마트 의성 육쪽마늘', category: '야채' },
    ]

    for (const lmp of largeMartProducts) {
      await prisma.largeMartProduct.create({ data: lmp })
    }

    // 5. 대형마트 겹침 상품 매핑 (사과, 배, 마늘)
    const largeMartMaps = [
      { productId: 1, largeMartProductId: 1 },
      { productId: 2, largeMartProductId: 2 },
      { productId: 6, largeMartProductId: 3 },
    ]

    for (const map of largeMartMaps) {
      await prisma.productLargeMartMap.create({ data: map })
    }

    // 6. 소상공인 매장 상품 등록
    const merchantProducts = [
      { id: 1, storeId: store.id, productId: 1, merchantProductName: '망원청과 꿀사과' },
      { id: 2, storeId: store.id, productId: 2, merchantProductName: '명품 제수용 배' },
      { id: 3, storeId: store.id, productId: 3, merchantProductName: '고당도 아삭 청포도' },
      { id: 4, storeId: store.id, productId: 4, merchantProductName: '볶음용 단양파' },
      { id: 5, storeId: store.id, productId: 5, merchantProductName: '국산 흙대파' },
      { id: 6, storeId: store.id, productId: 6, merchantProductName: '국산 통마늘 한망' },
    ]

    for (const mp of merchantProducts) {
      await prisma.merchantProduct.create({ data: mp })
    }

    // 7. 연월 마스터 정보 입력 (3개월 판매 내역용 + 6월 예측용)
    const months = [
      { id: 202603, year: 2026, month: 3, monthLabel: '2026-03' },
      { id: 202604, year: 2026, month: 4, monthLabel: '2026-04' },
      { id: 202605, year: 2026, month: 5, monthLabel: '2026-05' },
      { id: 202606, year: 2026, month: 6, monthLabel: '2026-06' },
    ]

    for (const m of months) {
      await prisma.timeMonth.create({ data: m })
    }

    // 8. 최근 3개월 판매(Sales) 데이터 주입
    // 3월(202603), 4월(202604), 5월(202605)
    const salesData = [
      // 사과 (id: 1) - 단가 3000원
      { merchantProductId: 1, monthId: 202603, qty: 45, unitPrice: 3000, revenue: 135000 },
      { merchantProductId: 1, monthId: 202604, qty: 52, unitPrice: 3000, revenue: 156000 },
      { merchantProductId: 1, monthId: 202605, qty: 59, unitPrice: 3000, revenue: 177000 },

      // 배 (id: 2) - 단가 5000원
      { merchantProductId: 2, monthId: 202603, qty: 20, unitPrice: 5000, revenue: 100000 },
      { merchantProductId: 2, monthId: 202604, qty: 22, unitPrice: 5000, revenue: 110000 },
      { merchantProductId: 2, monthId: 202605, qty: 24, unitPrice: 5000, revenue: 120000 },

      // 청포도 (id: 3) - 단가 4000원
      { merchantProductId: 3, monthId: 202603, qty: 80, unitPrice: 4000, revenue: 320000 },
      { merchantProductId: 3, monthId: 202604, qty: 85, unitPrice: 4000, revenue: 340000 },
      { merchantProductId: 3, monthId: 202605, qty: 90, unitPrice: 4000, revenue: 360000 },

      // 양파 (id: 4) - 단가 1500원
      { merchantProductId: 4, monthId: 202603, qty: 110, unitPrice: 1500, revenue: 165000 },
      { merchantProductId: 4, monthId: 202604, qty: 120, unitPrice: 1500, revenue: 180000 },
      { merchantProductId: 4, monthId: 202605, qty: 130, unitPrice: 1500, revenue: 195000 },

      // 대파 (id: 5) - 단가 2000원
      { merchantProductId: 5, monthId: 202603, qty: 190, unitPrice: 2000, revenue: 380000 },
      { merchantProductId: 5, monthId: 202604, qty: 200, unitPrice: 2000, revenue: 400000 },
      { merchantProductId: 5, monthId: 202605, qty: 210, unitPrice: 2000, revenue: 420000 },

      // 마늘 (id: 6) - 단가 3500원
      { merchantProductId: 6, monthId: 202603, qty: 35, unitPrice: 3500, revenue: 122500 },
      { merchantProductId: 6, monthId: 202604, qty: 40, unitPrice: 3500, revenue: 140000 },
      { merchantProductId: 6, monthId: 202605, qty: 45, unitPrice: 3500, revenue: 157500 },
    ]

    for (const sale of salesData) {
      await prisma.sale.create({ data: sale })
    }

    return NextResponse.json({
      success: true,
      message: '시드 데이터 주입이 성공적으로 완료되었습니다.',
      storeId: store.id,
    })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
