'use strict';
/* ============================================================
   상장주식 세무조정 자동화 시스템 - main.js
   설계 원칙:
     - localStorage를 인메모리 DB로 활용
     - 세무상 장부가 = 회계상 장부가 + 유보잔액 (reserve_bal)
     - 이동평균법·총평균법 병렬 관리
     - 매 거래 시마다 항등식 자동 검증
   ============================================================ */

/* ──────────────────────────────────────────────────────────
   localStorage 키 상수
   ────────────────────────────────────────────────────────── */
const KEYS = {
  STOCK:  'stockMaster',      // 주식 마스터
  ENTITY: 'entityMaster',     // 엔티티 마스터
  TX:     'transactions',     // 회계 거래
  BASIS:  'taxBasis',         // 세무 원가 (이동평균·총평균 병렬)
  LEDGER: 'reserveLedger',    // 유보 원장
  INIT:   'sysInitialized'    // 초기화 완료 여부
};

/* ── 상장주식 마스터 데이터베이스 (종목명 드롭다운용) ─────────────────
   ISIN 미확인 종목은 빈 문자열 — 사용자가 직접 보완 가능               */
const STOCK_DB = [
  /* KOSPI 대형주 */
  { name:'삼성전자',          code:'005930', market:'KOSPI',  isin:'KR7005930003' },
  { name:'SK하이닉스',        code:'000660', market:'KOSPI',  isin:'KR7000660001' },
  { name:'LG에너지솔루션',    code:'373220', market:'KOSPI',  isin:'KR7373220003' },
  { name:'삼성바이오로직스',  code:'207940', market:'KOSPI',  isin:'KR7207940008' },
  { name:'현대차',            code:'005380', market:'KOSPI',  isin:'KR7005380001' },
  { name:'기아',              code:'000270', market:'KOSPI',  isin:'KR7000270009' },
  { name:'POSCO홀딩스',       code:'005490', market:'KOSPI',  isin:'KR7005490008' },
  { name:'삼성SDI',           code:'006400', market:'KOSPI',  isin:'KR7006400006' },
  { name:'LG화학',            code:'051910', market:'KOSPI',  isin:'KR7051910008' },
  { name:'셀트리온',          code:'068270', market:'KOSPI',  isin:'KR7068270008' },
  { name:'KB금융',            code:'105560', market:'KOSPI',  isin:'KR7105560005' },
  { name:'신한지주',          code:'055550', market:'KOSPI',  isin:'KR7055550008' },
  { name:'삼성물산',          code:'028260', market:'KOSPI',  isin:'KR7028260008' },
  { name:'현대모비스',        code:'012330', market:'KOSPI',  isin:'KR7012330007' },
  { name:'카카오',            code:'035720', market:'KOSPI',  isin:'KR7035720002' },
  { name:'NAVER',             code:'035420', market:'KOSPI',  isin:'KR7035420009' },
  { name:'LG전자',            code:'066570', market:'KOSPI',  isin:'KR7066570007' },
  { name:'삼성전기',          code:'009150', market:'KOSPI',  isin:'KR7009150004' },
  { name:'SK텔레콤',          code:'017670', market:'KOSPI',  isin:'KR7017670001' },
  { name:'KT&G',              code:'033780', market:'KOSPI',  isin:'KR7033780008' },
  { name:'하나금융지주',      code:'086790', market:'KOSPI',  isin:'KR7086790004' },
  { name:'우리금융지주',      code:'316140', market:'KOSPI',  isin:'KR7316140003' },
  { name:'SK이노베이션',      code:'096770', market:'KOSPI',  isin:'' },
  { name:'한국전력',          code:'015760', market:'KOSPI',  isin:'' },
  { name:'SK',               code:'034730', market:'KOSPI',  isin:'' },
  { name:'LG',               code:'003550', market:'KOSPI',  isin:'' },
  { name:'삼성생명',          code:'032830', market:'KOSPI',  isin:'' },
  { name:'삼성화재',          code:'000810', market:'KOSPI',  isin:'' },
  { name:'메리츠금융지주',    code:'138040', market:'KOSPI',  isin:'' },
  { name:'크래프톤',          code:'259960', market:'KOSPI',  isin:'' },
  { name:'두산에너빌리티',    code:'034020', market:'KOSPI',  isin:'' },
  { name:'포스코퓨처엠',      code:'003670', market:'KOSPI',  isin:'' },
  { name:'한화에어로스페이스',code:'012450', market:'KOSPI',  isin:'' },
  { name:'LG이노텍',          code:'011070', market:'KOSPI',  isin:'' },
  { name:'현대건설',          code:'000720', market:'KOSPI',  isin:'' },
  { name:'현대제철',          code:'004020', market:'KOSPI',  isin:'' },
  { name:'고려아연',          code:'010130', market:'KOSPI',  isin:'' },
  { name:'삼성중공업',        code:'010140', market:'KOSPI',  isin:'' },
  { name:'HD현대',            code:'267250', market:'KOSPI',  isin:'' },
  { name:'HD현대중공업',      code:'329180', market:'KOSPI',  isin:'' },
  { name:'한국항공우주',      code:'047810', market:'KOSPI',  isin:'' },
  { name:'삼성엔지니어링',    code:'028050', market:'KOSPI',  isin:'' },
  { name:'롯데케미칼',        code:'011170', market:'KOSPI',  isin:'' },
  { name:'한화솔루션',        code:'009830', market:'KOSPI',  isin:'' },
  { name:'KT',               code:'030200', market:'KOSPI',  isin:'' },
  { name:'아모레퍼시픽',      code:'090430', market:'KOSPI',  isin:'' },
  { name:'CJ제일제당',        code:'097950', market:'KOSPI',  isin:'' },
  { name:'금호석유',          code:'011780', market:'KOSPI',  isin:'' },
  { name:'LS ELECTRIC',       code:'010120', market:'KOSPI',  isin:'' },
  { name:'현대글로비스',      code:'086280', market:'KOSPI',  isin:'' },
  { name:'S-Oil',             code:'010950', market:'KOSPI',  isin:'' },
  { name:'SK바이오사이언스',  code:'302440', market:'KOSPI',  isin:'' },
  { name:'카카오뱅크',        code:'323410', market:'KOSPI',  isin:'' },
  { name:'카카오페이',        code:'377300', market:'KOSPI',  isin:'' },
  { name:'HMM',              code:'011200', market:'KOSPI',  isin:'' },
  { name:'대한항공',          code:'003490', market:'KOSPI',  isin:'' },
  { name:'이마트',            code:'139480', market:'KOSPI',  isin:'' },
  { name:'SK스퀘어',          code:'402340', market:'KOSPI',  isin:'' },
  { name:'하이브',            code:'352820', market:'KOSPI',  isin:'' },
  { name:'엔씨소프트',        code:'036570', market:'KOSPI',  isin:'' },
  { name:'넷마블',            code:'251270', market:'KOSPI',  isin:'' },
  /* KOSDAQ 주요 종목 */
  { name:'에코프로비엠',      code:'247540', market:'KOSDAQ', isin:'KR7247540005' },
  { name:'에코프로',          code:'086520', market:'KOSDAQ', isin:'KR7086520009' },
  { name:'셀트리온헬스케어',  code:'091990', market:'KOSDAQ', isin:'KR7091990007' },
  { name:'카카오게임즈',      code:'293490', market:'KOSDAQ', isin:'' },
  { name:'엘앤에프',          code:'066970', market:'KOSDAQ', isin:'' },
  { name:'씨젠',              code:'096530', market:'KOSDAQ', isin:'' },
  { name:'펄어비스',          code:'263750', market:'KOSDAQ', isin:'' },
  { name:'HLB',              code:'028300', market:'KOSDAQ', isin:'' },
  { name:'리노공업',          code:'058470', market:'KOSDAQ', isin:'' },
  { name:'알테오젠',          code:'196170', market:'KOSDAQ', isin:'' },
  { name:'클래시스',          code:'214150', market:'KOSDAQ', isin:'' },
  { name:'레고켐바이오',      code:'141080', market:'KOSDAQ', isin:'' },
  { name:'오스템임플란트',    code:'048260', market:'KOSDAQ', isin:'' },
  { name:'솔브레인',          code:'357780', market:'KOSDAQ', isin:'' },
  { name:'파마리서치',        code:'214450', market:'KOSDAQ', isin:'' },
  { name:'에스티팜',          code:'237690', market:'KOSDAQ', isin:'' },
  { name:'심텍',              code:'222800', market:'KOSDAQ', isin:'' },
  { name:'원익IPS',           code:'240810', market:'KOSDAQ', isin:'' },
  { name:'CJ ENM',            code:'035760', market:'KOSDAQ', isin:'' },
  { name:'케이엠더블유',      code:'032500', market:'KOSDAQ', isin:'' },
  { name:'셀트리온제약',      code:'068760', market:'KOSDAQ', isin:'' },
  { name:'덴티움',            code:'145720', market:'KOSDAQ', isin:'' },
  { name:'에스엠',            code:'041510', market:'KOSDAQ', isin:'' },
  { name:'JYP Ent.',         code:'035900', market:'KOSDAQ', isin:'' },
  { name:'YG엔터테인먼트',   code:'122870', market:'KOSDAQ', isin:'' },
  { name:'컴투스',            code:'078340', market:'KOSDAQ', isin:'' },
  { name:'더블유게임즈',      code:'192080', market:'KOSDAQ', isin:'' },
];

/* ──────────────────────────────────────────────────────────
   DB 모듈 - localStorage CRUD
   ────────────────────────────────────────────────────────── */
const DB = {
  /* 전체 배열 조회 */
  getAll(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  },

  /* 전체 배열 저장 */
  saveAll(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
  },

  /* 단일 레코드 삽입(없으면) 또는 업데이트(있으면) */
  upsert(key, record, idField = 'id') {
    const data = this.getAll(key);
    const idx  = data.findIndex(r => r[idField] === record[idField]);
    if (idx >= 0) {
      data[idx] = { ...data[idx], ...record };
    } else {
      data.push(record);
    }
    this.saveAll(key, data);
  },

  /* 레코드 추가 (append) */
  insert(key, record) {
    const data = this.getAll(key);
    data.push(record);
    this.saveAll(key, data);
  },

  /* ID로 단일 레코드 조회 */
  findById(key, id, idField = 'id') {
    return this.getAll(key).find(r => r[idField] === id) || null;
  },

  /* 조건 함수로 배열 필터링 */
  find(key, predicate) {
    return this.getAll(key).filter(predicate);
  },

  /* 레코드 삭제 */
  delete(key, id, idField = 'id') {
    const data = this.getAll(key).filter(r => r[idField] !== id);
    this.saveAll(key, data);
  },

  /* 키 전체 삭제 */
  clear(key) {
    localStorage.removeItem(key);
  }
};

/* ──────────────────────────────────────────────────────────
   숫자·날짜 포맷 유틸리티
   ────────────────────────────────────────────────────────── */
const fmt = {
  /* 원화 콤마 포맷 (예: 1,234,567원) */
  money(n) {
    if (n == null || isNaN(n)) return '-';
    return Math.round(n).toLocaleString('ko-KR') + '원';
  },

  /* 콤마 숫자 (단위 없음) */
  num(n) {
    if (n == null || isNaN(n)) return '-';
    return Math.round(n).toLocaleString('ko-KR');
  },

  /* 소수점 포함 단가 (최대 2자리) */
  price(n) {
    if (n == null || isNaN(n)) return '-';
    return Number(n).toLocaleString('ko-KR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }) + '원';
  },

  /* 부호 포함 금액 (+X원 / -X원) */
  signed(n) {
    if (n == null || isNaN(n)) return '-';
    const abs = Math.abs(Math.round(n)).toLocaleString('ko-KR');
    return (n >= 0 ? '+' : '\u2212') + abs + '원';
  },

  /* 날짜 앞 10자리만 (YYYY-MM-DD) */
  date(d) {
    return d ? String(d).substring(0, 10) : '-';
  }
};

/* ──────────────────────────────────────────────────────────
   고유 ID 생성 (prefix_타임스탬프_난수)
   ────────────────────────────────────────────────────────── */
let _seq = 0;
function genId(prefix = 'ID') {
  _seq++;
  return `${prefix}_${Date.now()}_${String(_seq).padStart(4, '0')}`;
}

/* ──────────────────────────────────────────────────────────
   세무 처리 엔진 (TaxEngine)
   - 매수(BUY), 평가(EVAL_UP / EVAL_DOWN), 매도(SELL) 처리
   - 세무조정(유보 발생/소멸) 자동 실행
   ────────────────────────────────────────────────────────── */
const TaxEngine = {

  /* 세무원가 레코드 조회 (없으면 기본값 반환) */
  getBasis(entityId, stockCode) {
    const id = `${entityId}_${stockCode}`;
    return DB.findById(KEYS.BASIS, id, 'basis_id') || {
      basis_id:        id,
      entity_id:       entityId,
      stock_code:      stockCode,
      qty:             0,
      acct_book_value: 0,   // 회계 장부가 (공정가치 기준)
      moving_avg_cost: 0,   // 세무 이동평균 단가
      total_avg_cost:  0,   // 세무 총평균 단가
      reserve_bal:     0,   // 유보 잔액 = 세무장부가(이동평균) - 회계장부가
      updated_at:      ''
    };
  },

  /* 세무원가 레코드 저장 */
  saveBasis(basis) {
    basis.updated_at = new Date().toISOString().substring(0, 10);
    DB.upsert(KEYS.BASIS, basis, 'basis_id');
  },

  /* 총평균단가 재계산: entity+stock 의 모든 BUY 기록 재집계 */
  calcTotalAvg(entityId, stockCode) {
    const buys = DB.find(KEYS.TX, r =>
      r.entity_id === entityId &&
      r.stock_code === stockCode &&
      r.tx_type === 'BUY'
    );
    /* 세무상 수수료 포함 여부는 회사의 회계처리 선택과 무관하게 자산분류로 고정됨
       (FVPL → 세법상 비용 인정/수수료 제외, FVOCI → 세법상 자산 가산/수수료 포함) */
    const stock   = DB.findById(KEYS.STOCK, stockCode, 'stock_code');
    const isFVOCI = stock?.asset_classification === 'FVOCI';
    const totalCost = buys.reduce((s, b) =>
      s + (b.unit_price * b.qty + (isFVOCI ? (b.commission || 0) : 0)), 0);
    const totalQty  = buys.reduce((s, b) => s + b.qty, 0);
    return totalQty > 0 ? totalCost / totalQty : 0;
  },

  /* ── 매수(BUY) 처리 ─────────────────────────────────────
     세법상 수수료 처리는 자산분류로 고정됨:
       - FVPL  → 수수료는 즉시 비용 인정 (세무원가 = 수수료 제외)
       - FVOCI → 수수료는 취득원가 가산 (세무원가 = 수수료 포함)
     회사의 실제 회계처리(fee_treatment: EXPENSE/CAPITALIZE)는 사용자가 선택하며,
     세법 처리와 다를 경우 매수 즉시 세무조정(유보) 발생:
       ① FVPL  + EXPENSE    → 회계=세무 → 조정 없음
       ② FVPL  + CAPITALIZE → 회계>세무 → [손금산입] 주식수수료(△유보)
       ③ FVOCI + CAPITALIZE → 회계=세무 → 조정 없음
       ④ FVOCI + EXPENSE    → 회계<세무 → [손금불산입] 주식수수료(유보)
     ──────────────────────────────────────────────────────── */
  processBuy(params) {
    const { tx_date, entity_id, stock_code, qty, unit_price, commission = 0, _txId } = params;

    const stock   = DB.findById(KEYS.STOCK, stock_code, 'stock_code');
    const isFVOCI = stock?.asset_classification === 'FVOCI';
    /* 회계처리 방식 미지정 시 분류별 기본값: FVPL→비용계상, FVOCI→자산계상 */
    const feeTreatment = params.fee_treatment || (isFVOCI ? 'CAPITALIZE' : 'EXPENSE');

    const baseCost = unit_price * qty;
    /* 회사 회계상 원가 (선택한 처리방식에 따름) */
    const acctCost = feeTreatment === 'CAPITALIZE' ? baseCost + commission : baseCost;
    /* 세법상 원가 (자산분류로 고정, 회사의 선택과 무관) */
    const taxCost  = isFVOCI ? baseCost + commission : baseCost;

    /* 거래 ID (수정 모드 재생 시에는 기존 ID 재사용) */
    const txId = _txId || genId('TX');

    /* 기존 세무원가 조회 */
    const basis = this.getBasis(entity_id, stock_code);

    /* 이동평균 단가 갱신 = (기존잔액 + 신규취득원가[세무]) / (기존수량 + 신규수량) */
    const newMovingTotal = basis.moving_avg_cost * basis.qty + taxCost;
    const newQty         = basis.qty + qty;
    const newMovingCost  = newQty > 0 ? newMovingTotal / newQty : 0;

    /* 회계 장부가 갱신 (회사가 선택한 회계처리 기준 원가만 가산) */
    const newAcctBook = basis.acct_book_value + acctCost;

    /* 회계-세무 미스매치 = 세무원가 - 회계원가 (이번 매수 건에 한정) */
    const feeMismatch = taxCost - acctCost;
    let adjType = '', adjDesc = '', adjDisp = '';
    if (Math.abs(feeMismatch) > 0.5) {
      adjDesc = '주식수수료';
      if (feeMismatch > 0) {
        /* 세무 > 회계: 회사가 비용으로 처리했지만 세법은 자산으로 인정(FVOCI+EXPENSE) → 손금불산입(유보) */
        adjType = '손금불산입';
        adjDisp = '유보';
      } else {
        /* 세무 < 회계: 회사가 자산으로 처리했지만 세법은 비용으로 인정(FVPL+CAPITALIZE) → 손금산입(△유보) */
        adjType = '손금산입';
        adjDisp = '△유보';
      }
    }
    const adjAmount = Math.abs(feeMismatch);

    /* 거래 저장 (수정 모드 재생 시에는 동일 ID로 덮어쓰기) */
    this._saveTx(_txId, {
      tx_id:                 txId,
      tx_date:               tx_date,
      entity_id:             entity_id,
      stock_code:            stock_code,
      tx_type:               'BUY',
      qty:                   qty,
      unit_price:            unit_price,
      commission:            commission,
      fee_treatment:         feeTreatment,
      asset_classification:  stock?.asset_classification || 'FVPL',
      acct_cost:             acctCost,       // 회계 취득원가 (회사 선택 처리방식 기준)
      acct_book_value:       newAcctBook,    // 매수 후 회계 장부가
      eval_gain_loss:        0,
      tax_adj_type:          adjType,
      tax_adj_amount:        adjAmount,
      tax_adj_disp:          adjDisp
    });

    /* 총평균 재계산 (방금 저장한 BUY 포함, 세무 취득원가 기준) */
    const newTotalCost = this.calcTotalAvg(entity_id, stock_code);

    /* 세무원가 업데이트 */
    basis.qty             = newQty;
    basis.acct_book_value = newAcctBook;
    basis.moving_avg_cost = newMovingCost;
    basis.total_avg_cost  = newTotalCost;
    /* 유보잔액 = 세무장부가(이동평균) - 회계장부가 */
    basis.reserve_bal = newMovingCost * newQty - newAcctBook;
    this.saveBasis(basis);

    /* 수수료 미스매치 → 매수 즉시 세무조정 + 유보 원장 기록 */
    if (adjAmount > 0.5) {
      const adjCode = `BUYFEE_${tx_date.replace(/-/g, '')}`;
      this._addLedgerEntry({
        base_date:    tx_date,
        entity_id:    entity_id,
        stock_code:   stock_code,
        adj_type:     adjType,
        adj_desc:     adjDesc,
        disp:         adjDisp,
        reserve_incr: feeMismatch > 0 ? adjAmount : 0,
        reserve_decr: feeMismatch < 0 ? adjAmount : 0,
        reserve_bal:  basis.reserve_bal,
        adj_code:     adjCode,
        ref_tx_id:    txId
      });
    }

    /* 검증 실행 */
    return ValidationEngine.check(entity_id, stock_code);
  },

  /* ── 평가(EVAL_UP / EVAL_DOWN) 처리 ────────────────────
     회계: 공정가치 평가손익 반영
     세무: 임의평가 불인정 → 세무조정(유보) 자동 생성
       - EVAL_UP:   [익금불산입] 주식평가이익 N원 (△유보)
       - EVAL_DOWN: [손금불산입] 주식평가손실 N원 (유보)
     ──────────────────────────────────────────────────────── */
  processEval(params) {
    const { tx_date, entity_id, stock_code, tx_type, eval_amount, _txId } = params;

    const txId  = _txId || genId('TX');
    const basis = this.getBasis(entity_id, stock_code);

    if (basis.qty === 0) {
      throw new Error('보유 수량이 없습니다. 먼저 매수 거래를 입력하세요.');
    }

    const stock   = DB.findById(KEYS.STOCK, stock_code, 'stock_code');
    const isFVOCI = stock?.asset_classification === 'FVOCI';

    /* 회계 장부가 변동 */
    let newAcctBook;
    let adjType;    // 세무조정 구분 (1차)
    let adjDesc;    // 세무조정 내용 (1차)
    let reserveChg; // 유보 잔액 변동액

    if (tx_type === 'EVAL_UP') {
      /* 평가이익: 회계장부가 증가, 세무불인정 → 익금불산입 */
      newAcctBook  = basis.acct_book_value + eval_amount;
      adjType      = '익금불산입';
      adjDesc      = '주식평가이익';
      /* 유보잔액 = 세무 - 회계 → 회계가 커지면 유보 감소 */
      reserveChg   = -eval_amount;
    } else {
      /* 평가손실: 회계장부가 감소, 세무불인정 → 손금불산입 */
      newAcctBook  = basis.acct_book_value - eval_amount;
      adjType      = '손금불산입';
      adjDesc      = '주식평가손실';
      /* 유보잔액 = 세무 - 회계 → 회계가 작아지면 유보 증가 */
      reserveChg   = eval_amount;
    }

    const prevReserveBal = basis.reserve_bal;
    const newReserveBal  = prevReserveBal + reserveChg;

    /* FVOCI 자산 → 양편조정: 1차(기타, 유보 변동 없음) + 2차(유보/△유보, 실제 변동) */
    let disp1 = tx_type === 'EVAL_UP' ? '△유보' : '유보';
    let adjType2 = '', adjDesc2 = '', disp2 = '';
    if (isFVOCI) {
      disp1    = '기타';
      /* FVOCI 평가손실의 1차 조정은 손금불산입이 아니라, 회계상 인식한 평가손실(자본 차감)을
         세무상 부인하여 원상복구시키는 손금산입(기타)으로 처리 */
      if (tx_type === 'EVAL_DOWN') adjType = '손금산입';
      adjType2 = tx_type === 'EVAL_UP' ? '손금산입' : '익금산입';
      adjDesc2 = 'FVOCI평가손익';
      disp2    = tx_type === 'EVAL_UP' ? '△유보' : '유보';
    }

    /* 거래 저장 */
    this._saveTx(_txId, {
      tx_id:                txId,
      tx_date:               tx_date,
      entity_id:             entity_id,
      stock_code:            stock_code,
      tx_type:               tx_type,
      qty:                   basis.qty,
      unit_price:            0,
      commission:            0,
      acct_cost:             0,
      acct_book_value:       newAcctBook,
      eval_gain_loss:        tx_type === 'EVAL_UP' ? eval_amount : -eval_amount,
      asset_classification:  stock?.asset_classification || 'FVPL',
      tax_adj_type:          adjType,
      tax_adj_amount:        eval_amount,
      tax_adj_disp:          disp1,
      tax_adj_type2:         adjType2,
      tax_adj_amount2:       isFVOCI ? eval_amount : 0,
      tax_adj_disp2:         disp2
    });

    /* 유보 원장 기록 */
    const adjCode = `${tx_type === 'EVAL_UP' ? 'EUP' : 'EDN'}_${tx_date.replace(/-/g, '')}`;

    if (isFVOCI) {
      /* 1차: 기타 (소득처분만, 유보 변동 없음) */
      this._addLedgerEntry({
        base_date:    tx_date,
        entity_id:    entity_id,
        stock_code:   stock_code,
        adj_type:     adjType,
        adj_desc:     adjDesc,
        disp:         '기타',
        reserve_incr: 0,
        reserve_decr: 0,
        reserve_bal:  prevReserveBal,
        adj_code:     adjCode,
        ref_tx_id:    txId
      });
      /* 2차: 유보/△유보 (실제 유보 잔액 변동) */
      this._addLedgerEntry({
        base_date:    tx_date,
        entity_id:    entity_id,
        stock_code:   stock_code,
        adj_type:     adjType2,
        adj_desc:     adjDesc2,
        disp:         disp2,
        reserve_incr: reserveChg > 0 ? reserveChg : 0,
        reserve_decr: reserveChg < 0 ? -reserveChg : 0,
        reserve_bal:  newReserveBal,
        adj_code:     adjCode,
        ref_tx_id:    txId
      });
    } else {
      this._addLedgerEntry({
        base_date:    tx_date,
        entity_id:    entity_id,
        stock_code:   stock_code,
        adj_type:     adjType,
        adj_desc:     adjDesc,
        disp:         disp1,
        reserve_incr: reserveChg > 0 ? reserveChg : 0,
        reserve_decr: reserveChg < 0 ? -reserveChg : 0,
        reserve_bal:  newReserveBal,
        adj_code:     adjCode,
        ref_tx_id:    txId
      });
    }

    /* 세무원가 업데이트 (수량·이동평균 단가는 변화 없음) */
    basis.acct_book_value = newAcctBook;
    basis.reserve_bal     = newReserveBal;
    this.saveBasis(basis);

    return ValidationEngine.check(entity_id, stock_code);
  },

  /* ── 매도(SELL) 처리 ─────────────────────────────────────
     회계: 처분손익 실현
     세무: 이동평균·총평균 기준 세무상 처분손익 계산
     유보: 과거 누적 유보를 비율만큼 전부 추인(소멸)
       - 평가이익 유보(reserve_bal < 0): [익금산입](유보)
       - 평가손실 유보(reserve_bal > 0): [손금산입](△유보)
     ──────────────────────────────────────────────────────── */
  processSell(params) {
    const { tx_date, entity_id, stock_code, qty, unit_price, commission = 0, _txId } = params;

    const txId  = _txId || genId('TX');
    const basis = this.getBasis(entity_id, stock_code);

    if (basis.qty === 0) {
      throw new Error('보유 수량이 없습니다.');
    }
    if (qty > basis.qty) {
      throw new Error(`매도 수량(${qty}주)이 보유 수량(${basis.qty}주)을 초과합니다.`);
    }

    /* 매도 비율 */
    const ratio    = qty / basis.qty;
    const proceeds = unit_price * qty - commission;  // 처분대가 (순액)

    /* 회계상 처분손익 */
    const acctBookSold   = basis.acct_book_value * ratio;
    const acctGainLoss   = proceeds - acctBookSold;

    /* 세무상 처분손익 - 이동평균법 */
    const taxBookMoving  = basis.moving_avg_cost * qty;
    const taxGainMoving  = proceeds - taxBookMoving;

    /* 세무상 처분손익 - 총평균법 */
    const taxBookTotal   = basis.total_avg_cost * qty;
    const taxGainTotal   = proceeds - taxBookTotal;

    /* 추인할 유보 = 보유분 중 매도 비율만큼 */
    const reserveToReverse = basis.reserve_bal * ratio;
    const newReserveBal    = basis.reserve_bal - reserveToReverse;

    /* 거래 저장 (세무상 처분손익 이동평균 기준 저장) */
    let adjType   = '';
    let adjDesc   = '';
    let adjDisp   = '';
    let adjAmount = Math.abs(reserveToReverse);

    if (Math.abs(reserveToReverse) > 0.5) {
      if (reserveToReverse < 0) {
        /* 평가이익 이연분 추인 → 익금산입(유보 증가 방향) */
        adjType = '익금산입';
        adjDesc = '주식평가이익 추인 (매도)';
        adjDisp = '유보';
      } else {
        /* 평가손실 이연분 추인 → 손금산입(유보 감소 방향) */
        adjType = '손금산입';
        adjDesc = '주식평가손실 추인 (매도)';
        adjDisp = '△유보';
      }
    }

    this._saveTx(_txId, {
      tx_id:           txId,
      tx_date:         tx_date,
      entity_id:       entity_id,
      stock_code:      stock_code,
      tx_type:         'SELL',
      qty:             qty,
      unit_price:      unit_price,
      commission:      commission,
      acct_cost:       acctBookSold,
      acct_book_value: basis.acct_book_value - acctBookSold,  // 매도 후 잔액
      eval_gain_loss:  acctGainLoss,
      tax_adj_type:    adjType,
      tax_adj_amount:  adjAmount,
      tax_adj_disp:    adjDisp,
      tax_gain_moving: taxGainMoving,
      tax_gain_total:  taxGainTotal
    });

    /* 유보 추인이 있을 때만 원장 기록 */
    if (adjAmount > 0.5) {
      const adjCode = `SELL_${tx_date.replace(/-/g, '')}`;
      this._addLedgerEntry({
        base_date:    tx_date,
        entity_id:    entity_id,
        stock_code:   stock_code,
        adj_type:     adjType,
        adj_desc:     adjDesc,
        disp:         adjDisp,
        reserve_incr: reserveToReverse > 0 ? 0 : Math.abs(reserveToReverse),  // 익금산입 시 발생(부호반전)
        reserve_decr: reserveToReverse > 0 ? reserveToReverse : Math.abs(reserveToReverse),
        reserve_bal:  newReserveBal,
        adj_code:     adjCode,
        ref_tx_id:    txId
      });
    }

    /* 세무원가 업데이트 */
    const newQty          = basis.qty - qty;
    basis.qty             = newQty;
    basis.acct_book_value = basis.acct_book_value - acctBookSold;
    basis.reserve_bal     = newReserveBal;
    /* 이동평균 단가는 매도해도 변하지 않음 */
    /* 총평균 단가도 매도로 변하지 않음 (기간 총매입 기준) */
    this.saveBasis(basis);

    return {
      validation:      ValidationEngine.check(entity_id, stock_code),
      acctGainLoss:    acctGainLoss,
      taxGainMoving:   taxGainMoving,
      taxGainTotal:    taxGainTotal,
      reserveReversed: reserveToReverse,
      adjType:         adjType
    };
  },

  /* 거래 레코드 저장 — 신규 생성 시 insert, 수정/재생(_txId 존재) 시 동일 ID로 완전 교체
     (delete 후 insert: 유형 변경 시 이전 유형의 잔존 필드가 섞이지 않도록 함) */
  _saveTx(txId, record) {
    if (txId) {
      DB.delete(KEYS.TX, txId, 'tx_id');
    }
    DB.insert(KEYS.TX, record);
  },

  /* 유보 원장 레코드 추가 */
  _addLedgerEntry(entry) {
    DB.insert(KEYS.LEDGER, {
      ledger_id:    genId('RL'),
      base_date:    entry.base_date,
      entity_id:    entry.entity_id,
      stock_code:   entry.stock_code,
      adj_type:     entry.adj_type,
      adj_desc:     entry.adj_desc,
      /* 소득처분 (유보/△유보/기타). 과거 데이터엔 없을 수 있어 표시 시 추론값으로 대체 가능 */
      disp:         entry.disp || (entry.adj_type.includes('불산입') ? '유보' : '△유보'),
      reserve_incr: Math.round(entry.reserve_incr),
      reserve_decr: Math.round(entry.reserve_decr),
      reserve_bal:  Math.round(entry.reserve_bal),
      adj_code:     entry.adj_code,
      ref_tx_id:    entry.ref_tx_id
    });
  },

  /* ── 주식배당/무상증자(STOCK_DIV) 처리 ───────────────────
     회계·세무상 금액 변동 없음 — 잔량만 증가, 단가는 하락
     유보: 변동 없음 (총액 불변)
     ──────────────────────────────────────────────────────── */
  processStockDiv(params) {
    const { tx_date, entity_id, stock_code, qty, _txId } = params;

    if (!qty || qty <= 0) {
      throw new Error('증가 주수를 입력하세요.');
    }

    const txId  = _txId || genId('TX');
    const basis = this.getBasis(entity_id, stock_code);

    if (basis.qty === 0) {
      throw new Error('보유 수량이 없습니다. 먼저 매수 거래를 입력하세요.');
    }

    const newQty        = basis.qty + qty;
    const newMovingCost = basis.moving_avg_cost * basis.qty / newQty;
    const newTotalCost  = basis.total_avg_cost  * basis.qty / newQty;

    this._saveTx(_txId, {
      tx_id:           txId,
      tx_date:         tx_date,
      entity_id:       entity_id,
      stock_code:      stock_code,
      tx_type:         'STOCK_DIV',
      qty:             qty,
      unit_price:      0,
      commission:      0,
      acct_cost:       0,
      acct_book_value: basis.acct_book_value,
      eval_gain_loss:  0,
      tax_adj_type:    '',
      tax_adj_amount:  0
    });

    basis.qty             = newQty;
    basis.moving_avg_cost = newMovingCost;
    basis.total_avg_cost  = newTotalCost;
    /* acct_book_value, reserve_bal 총액 불변 */
    this.saveBasis(basis);

    return ValidationEngine.check(entity_id, stock_code);
  },

  /* ── 액면분할(STOCK_SPLIT) 처리 ──────────────────────────
     회계·세무상 금액 변동 없음 — 잔량은 분할비율만큼 증가, 단가는 비율만큼 하락
     유보: 변동 없음 (총액 불변)
     ──────────────────────────────────────────────────────── */
  processStockSplit(params) {
    const { tx_date, entity_id, stock_code, split_ratio, _txId } = params;

    if (!split_ratio || split_ratio <= 1) {
      throw new Error('분할 비율은 1보다 커야 합니다.');
    }

    const txId  = _txId || genId('TX');
    const basis = this.getBasis(entity_id, stock_code);

    if (basis.qty === 0) {
      throw new Error('보유 수량이 없습니다. 먼저 매수 거래를 입력하세요.');
    }

    const newQty        = Math.round(basis.qty * split_ratio);
    const newMovingCost = basis.moving_avg_cost / split_ratio;
    const newTotalCost  = basis.total_avg_cost  / split_ratio;

    this._saveTx(_txId, {
      tx_id:           txId,
      tx_date:         tx_date,
      entity_id:       entity_id,
      stock_code:      stock_code,
      tx_type:         'STOCK_SPLIT',
      qty:             newQty - basis.qty,
      unit_price:      0,
      commission:      0,
      acct_cost:       0,
      acct_book_value: basis.acct_book_value,
      eval_gain_loss:  0,
      tax_adj_type:    '',
      tax_adj_amount:  0,
      split_ratio:     split_ratio
    });

    basis.qty             = newQty;
    basis.moving_avg_cost = newMovingCost;
    basis.total_avg_cost  = newTotalCost;
    /* acct_book_value, reserve_bal 총액 불변 */
    this.saveBasis(basis);

    return ValidationEngine.check(entity_id, stock_code);
  },

  /* ── 포지션 재계산(Replay) ───────────────────────────────
     이동평균법은 거래 순서에 의존하는 누적 계산이므로, 거래 1건을 수정하면
     해당 엔티티·종목의 모든 거래를 거래일자 순으로 처음부터 다시 재생해야 함.
     기존 유보원장·세무원가만 초기화하고, 거래(TX) 레코드는 그대로 둔 채
     각 거래의 tx_id를 재사용하여 동일 레코드를 덮어쓴다. ────────────────── */
  rebuildPosition(entityId, stockCode) {
    const history = DB.getAll(KEYS.TX)
      .filter(t => t.entity_id === entityId && t.stock_code === stockCode)
      .sort((a, b) => a.tx_date === b.tx_date
        ? String(a.tx_id).localeCompare(String(b.tx_id))
        : a.tx_date.localeCompare(b.tx_date));

    /* 해당 포지션의 유보원장·세무원가 초기화 */
    DB.saveAll(KEYS.LEDGER, DB.getAll(KEYS.LEDGER).filter(l =>
      !(l.entity_id === entityId && l.stock_code === stockCode)));
    DB.delete(KEYS.BASIS, `${entityId}_${stockCode}`, 'basis_id');

    /* 거래일자 순으로 재생 — 각 process* 함수가 동일 tx_id로 레코드를 덮어씀 */
    history.forEach(t => {
      const common = { tx_date: t.tx_date, entity_id: entityId, stock_code: stockCode, _txId: t.tx_id };
      if (t.tx_type === 'BUY') {
        this.processBuy({ ...common, qty: t.qty, unit_price: t.unit_price, commission: t.commission || 0, fee_treatment: t.fee_treatment });
      } else if (t.tx_type === 'SELL') {
        this.processSell({ ...common, qty: t.qty, unit_price: t.unit_price, commission: t.commission || 0 });
      } else if (t.tx_type === 'STOCK_DIV') {
        this.processStockDiv({ ...common, qty: t.qty });
      } else if (t.tx_type === 'STOCK_SPLIT') {
        this.processStockSplit({ ...common, split_ratio: t.split_ratio });
      } else if (t.tx_type === 'EVAL_UP' || t.tx_type === 'EVAL_DOWN') {
        this.processEval({ ...common, tx_type: t.tx_type, eval_amount: t.tax_adj_amount });
      }
    });

    if (history.length === 0) {
      return { ok: true, diff_moving: 0, diff_total: 0 };
    }
    return ValidationEngine.check(entityId, stockCode);
  },

  /* ── 거래 수정 ─────────────────────────────────────────
     ID 기반으로 기존 거래를 찾아 새 값으로 덮어쓴 뒤, 영향받는 포지션(들)을
     전부 재계산한다. 실패 시(예: 매도 가능 수량 초과) 원본 상태로 롤백. ── */
  updateTransaction(txId, fields) {
    const orig = DB.findById(KEYS.TX, txId, 'tx_id');
    if (!orig) {
      throw new Error('수정할 거래를 찾을 수 없습니다.');
    }

    /* 실패 시 롤백을 위한 전체 스냅샷 */
    const snapshot = {
      tx:     DB.getAll(KEYS.TX),
      ledger: DB.getAll(KEYS.LEDGER),
      basis:  DB.getAll(KEYS.BASIS)
    };

    const oldEntity = orig.entity_id;
    const oldStock  = orig.stock_code;

    const base = {
      tx_id:      txId,
      tx_date:    fields.tx_date,
      entity_id:  fields.entity_id,
      stock_code: fields.stock_code,
      tx_type:    fields.tx_type
    };
    let record;
    if (fields.tx_type === 'BUY') {
      record = { ...base, qty: fields.qty, unit_price: fields.unit_price, commission: fields.commission || 0, fee_treatment: fields.fee_treatment };
    } else if (fields.tx_type === 'SELL') {
      record = { ...base, qty: fields.qty, unit_price: fields.unit_price, commission: fields.commission || 0 };
    } else if (fields.tx_type === 'STOCK_DIV') {
      record = { ...base, qty: fields.qty, unit_price: 0, commission: 0 };
    } else if (fields.tx_type === 'STOCK_SPLIT') {
      record = { ...base, qty: 0, unit_price: 0, commission: 0, split_ratio: fields.split_ratio };
    } else {
      /* EVAL_UP / EVAL_DOWN */
      record = { ...base, qty: 0, unit_price: 0, commission: 0, tax_adj_amount: fields.eval_amount };
    }

    DB.delete(KEYS.TX, txId, 'tx_id');
    DB.insert(KEYS.TX, record);

    try {
      this.rebuildPosition(oldEntity, oldStock);
      if (fields.entity_id !== oldEntity || fields.stock_code !== oldStock) {
        this.rebuildPosition(fields.entity_id, fields.stock_code);
      }
    } catch (err) {
      /* 원본 상태로 롤백 */
      DB.saveAll(KEYS.TX,     snapshot.tx);
      DB.saveAll(KEYS.LEDGER, snapshot.ledger);
      DB.saveAll(KEYS.BASIS,  snapshot.basis);
      throw err;
    }

    return ValidationEngine.check(fields.entity_id, fields.stock_code);
  },

  /* 거래 예정 전 세무조정 미리보기용 계산 (저장 안 함) */
  /* ── 미리보기 전용 기초 잔액 역산(Rollback) ──────────────────
     거래 수정 모드에서는 TaxEngine.getBasis()로 가져온 현재 basis에
     '수정 대상 거래(origTx)'의 효과가 이미 누적 반영돼 있다. 미리보기는
     "이 거래가 반영되기 전" 기준으로 보여줘야 하므로, origTx의 유형별로
     basis 값을 역으로 되돌린 임시 기초값을 만들어 사용한다.
     ⚠ 화면 미리보기 전용 근사 계산이며, 실제 저장/재계산은 항상
       TaxEngine.rebuildPosition()의 전체 재생(Replay)으로 처리되므로
       이 함수의 결과가 DB에 영향을 주지 않는다. ───────────────── */
  _previewBasis(entityId, stockCode, editingTxId) {
    const basis = this.getBasis(entityId, stockCode);
    if (!editingTxId) return basis;

    const origTx = DB.findById(KEYS.TX, editingTxId, 'tx_id');
    if (!origTx || origTx.entity_id !== entityId || origTx.stock_code !== stockCode) {
      /* 수정 중인 거래가 현재 선택된 포지션의 것이 아니면(엔티티/종목을 바꾸는 중)
         역산이 의미가 없으므로 현재 상태를 그대로 사용 */
      return basis;
    }

    const rolled = { ...basis };

    if (origTx.tx_type === 'BUY') {
      const stock   = DB.findById(KEYS.STOCK, stockCode, 'stock_code');
      const isFVOCI = stock?.asset_classification === 'FVOCI';
      const origTaxCost = isFVOCI
        ? (origTx.unit_price * origTx.qty + (origTx.commission || 0))
        : (origTx.unit_price * origTx.qty);

      rolled.qty             = basis.qty - origTx.qty;
      rolled.acct_book_value = basis.acct_book_value - origTx.acct_cost;

      const movingTotalBefore = basis.moving_avg_cost * basis.qty - origTaxCost;
      rolled.moving_avg_cost  = rolled.qty > 0 ? movingTotalBefore / rolled.qty : 0;
      rolled.reserve_bal      = movingTotalBefore - rolled.acct_book_value;

      /* 총평균은 순서 무관(전체 매수 평균)이므로 해당 거래만 제외하고 정확히 재계산 */
      const otherBuys = DB.find(KEYS.TX, r =>
        r.entity_id === entityId && r.stock_code === stockCode &&
        r.tx_type === 'BUY' && r.tx_id !== origTx.tx_id);
      const totalCost = otherBuys.reduce((s, b) =>
        s + (b.unit_price * b.qty + (isFVOCI ? (b.commission || 0) : 0)), 0);
      const totalQty  = otherBuys.reduce((s, b) => s + b.qty, 0);
      rolled.total_avg_cost = totalQty > 0 ? totalCost / totalQty : 0;

    } else if (origTx.tx_type === 'SELL') {
      rolled.qty             = basis.qty + origTx.qty;
      rolled.acct_book_value = basis.acct_book_value + origTx.acct_cost;
      /* 이동평균·총평균 단가는 매도로 변하지 않으므로 그대로 유지 */

      let reserveToReverse = 0;
      if (origTx.tax_adj_type === '익금산입')      reserveToReverse = -origTx.tax_adj_amount;
      else if (origTx.tax_adj_type === '손금산입') reserveToReverse =  origTx.tax_adj_amount;
      rolled.reserve_bal = basis.reserve_bal + reserveToReverse;

    } else if (origTx.tx_type === 'EVAL_UP') {
      rolled.acct_book_value = basis.acct_book_value - origTx.tax_adj_amount;
      rolled.reserve_bal     = basis.reserve_bal + origTx.tax_adj_amount;

    } else if (origTx.tx_type === 'EVAL_DOWN') {
      rolled.acct_book_value = basis.acct_book_value + origTx.tax_adj_amount;
      rolled.reserve_bal     = basis.reserve_bal - origTx.tax_adj_amount;

    } else if (origTx.tx_type === 'STOCK_DIV') {
      const oldQty = basis.qty - origTx.qty;
      rolled.qty = oldQty;
      if (oldQty > 0) {
        rolled.moving_avg_cost = basis.moving_avg_cost * basis.qty / oldQty;
        rolled.total_avg_cost  = basis.total_avg_cost  * basis.qty / oldQty;
      }

    } else if (origTx.tx_type === 'STOCK_SPLIT') {
      const ratio  = origTx.split_ratio || 1;
      const oldQty = ratio > 0 ? Math.round(basis.qty / ratio) : basis.qty;
      rolled.qty = oldQty;
      rolled.moving_avg_cost = basis.moving_avg_cost * ratio;
      rolled.total_avg_cost  = basis.total_avg_cost  * ratio;
    }

    return rolled;
  },

  previewBuy(params) {
    const { entity_id, stock_code, qty, unit_price, commission = 0, _editingTxId } = params;
    const stock     = DB.findById(KEYS.STOCK, stock_code, 'stock_code');
    const isFVOCI   = stock?.asset_classification === 'FVOCI';
    const feeTreatment = params.fee_treatment || (isFVOCI ? 'CAPITALIZE' : 'EXPENSE');

    const baseCost = unit_price * qty;
    const acctCost = feeTreatment === 'CAPITALIZE' ? baseCost + commission : baseCost;  // 회사 회계상 원가
    const taxCost  = isFVOCI ? baseCost + commission : baseCost;                        // 세법상 원가 (분류로 고정)

    const basis     = this._previewBasis(entity_id, stock_code, _editingTxId);
    const newQty    = basis.qty + qty;
    const newMoving = newQty > 0
      ? (basis.moving_avg_cost * basis.qty + taxCost) / newQty
      : 0;
    const newAcct   = basis.acct_book_value + acctCost;

    const feeMismatch = taxCost - acctCost;
    let adjType = '', adjDisp = '';
    if (Math.abs(feeMismatch) > 0.5) {
      if (feeMismatch > 0) { adjType = '손금불산입'; adjDisp = '유보'; }
      else                 { adjType = '손금산입';   adjDisp = '△유보'; }
    }

    return {
      costTotal: acctCost, acctCost, taxCost, feeAdj: Math.abs(feeMismatch),
      feeTreatment, isFVOCI, adjType, adjDisp,
      newQty, newMovingCost: newMoving,
      newAcctBook: newAcct,
      newReserveBal: newMoving * newQty - newAcct,
      baseQty: basis.qty, baseAcctBook: basis.acct_book_value,
      rolledBack: !!_editingTxId
    };
  },

  previewEval(params) {
    const { entity_id, stock_code, tx_type, eval_amount, _editingTxId } = params;
    const basis      = this._previewBasis(entity_id, stock_code, _editingTxId);
    const stock      = DB.findById(KEYS.STOCK, stock_code, 'stock_code');
    const isFVOCI    = stock?.asset_classification === 'FVOCI';
    const reserveChg = tx_type === 'EVAL_UP' ? -eval_amount : eval_amount;

    const result = {
      prevAcct:     basis.acct_book_value,
      newAcct:      tx_type === 'EVAL_UP'
                      ? basis.acct_book_value + eval_amount
                      : basis.acct_book_value - eval_amount,
      prevReserve:  basis.reserve_bal,
      newReserve:   basis.reserve_bal + reserveChg,
      adjType:      tx_type === 'EVAL_UP' ? '익금불산입' : '손금불산입',
      adjDesc:      tx_type === 'EVAL_UP' ? '주식평가이익' : '주식평가손실',
      isFVOCI,
      rolledBack:   !!_editingTxId
    };

    if (isFVOCI) {
      result.disp1 = '기타';
      /* FVOCI 평가손실의 1차 조정은 손금불산입이 아니라, 회계상 인식한 평가손실(자본 차감)을
         세무상 부인하여 원상복구시키는 손금산입(기타)으로 처리 */
      if (tx_type === 'EVAL_DOWN') result.adjType = '손금산입';
      result.adjType2 = tx_type === 'EVAL_UP' ? '손금산입' : '익금산입';
      result.adjDesc2 = 'FVOCI평가손익';
      result.disp2    = tx_type === 'EVAL_UP' ? '△유보' : '유보';
    } else {
      result.disp1 = tx_type === 'EVAL_UP' ? '△유보' : '유보';
    }
    return result;
  },

  previewStockDiv(params) {
    const { entity_id, stock_code, qty, _editingTxId } = params;
    const basis = this._previewBasis(entity_id, stock_code, _editingTxId);
    if (!basis.qty) return null;
    const newQty    = basis.qty + qty;
    const newMoving = basis.moving_avg_cost * basis.qty / newQty;
    const newTotal  = basis.total_avg_cost  * basis.qty / newQty;
    return {
      newQty, newMoving, newTotal, acctBook: basis.acct_book_value, reserveBal: basis.reserve_bal,
      baseQty: basis.qty, rolledBack: !!_editingTxId
    };
  },

  previewStockSplit(params) {
    const { entity_id, stock_code, split_ratio, _editingTxId } = params;
    const basis = this._previewBasis(entity_id, stock_code, _editingTxId);
    if (!basis.qty) return null;
    const newQty    = Math.round(basis.qty * split_ratio);
    const newMoving = basis.moving_avg_cost / split_ratio;
    const newTotal  = basis.total_avg_cost  / split_ratio;
    return {
      newQty, newMoving, newTotal, acctBook: basis.acct_book_value, reserveBal: basis.reserve_bal,
      baseQty: basis.qty, rolledBack: !!_editingTxId
    };
  },

  previewSell(params) {
    const { entity_id, stock_code, qty, unit_price, commission = 0, _editingTxId } = params;
    const basis         = this._previewBasis(entity_id, stock_code, _editingTxId);
    if (!basis.qty) return null;
    const ratio         = qty / basis.qty;
    const proceeds      = unit_price * qty - commission;
    const acctBookSold  = basis.acct_book_value * ratio;
    const reserveRev    = basis.reserve_bal * ratio;
    return {
      proceeds,
      acctBookSold,
      acctGain:      proceeds - acctBookSold,
      taxGainMoving: proceeds - basis.moving_avg_cost * qty,
      taxGainTotal:  proceeds - basis.total_avg_cost  * qty,
      reserveToRev:  reserveRev,
      newReserve:    basis.reserve_bal - reserveRev,
      baseQty:       basis.qty,
      rolledBack:    !!_editingTxId,
      adjType:       reserveRev < -0.5 ? '익금산입'
                   : reserveRev >  0.5 ? '손금산입'
                   : '',
      adjDesc:       reserveRev < -0.5 ? '주식평가이익 추인 (매도)'
                   : reserveRev >  0.5 ? '주식평가손실 추인 (매도)'
                   : ''
    };
  }
};

/* ──────────────────────────────────────────────────────────
   검증 엔진 (ValidationEngine)
   항등식: 세무장부가(이동평균) = 회계장부가 + 유보잔액
   ────────────────────────────────────────────────────────── */
const ValidationEngine = {

  /* 단일 포지션 검증 */
  check(entityId, stockCode) {
    const basis = TaxEngine.getBasis(entityId, stockCode);
    if (basis.qty === 0) {
      return { ok: true, diff_moving: 0, diff_total: 0 };
    }

    /* 이동평균법 기준 항등식 */
    const taxMoving   = Math.round(basis.moving_avg_cost * basis.qty);
    const calcAcct    = Math.round(basis.acct_book_value + basis.reserve_bal);
    const diffMoving  = taxMoving - calcAcct;

    /* 총평균법 기준 항등식 (유보는 이동평균 기준이므로 참고용) */
    const taxTotal    = Math.round(basis.total_avg_cost * basis.qty);
    const diffTotal   = taxTotal - calcAcct;

    return {
      ok:           Math.abs(diffMoving) <= 1,  // ±1원 허용 (부동소수점)
      diff_moving:  diffMoving,
      diff_total:   diffTotal,
      tax_moving:   taxMoving,
      tax_total:    taxTotal,
      acct_book:    Math.round(basis.acct_book_value),
      reserve_bal:  Math.round(basis.reserve_bal)
    };
  },

  /* 전체 포지션 일괄 검증 → Red Flag 목록 반환 */
  checkAll() {
    const flags = [];
    DB.getAll(KEYS.BASIS).forEach(b => {
      if (b.qty === 0) return;
      const result = this.check(b.entity_id, b.stock_code);
      if (!result.ok) {
        flags.push({
          entity_id:  b.entity_id,
          stock_code: b.stock_code,
          diff:       result.diff_moving,
          detail:     result
        });
      }
    });
    return flags;
  }
};

/* ──────────────────────────────────────────────────────────
   UI 모듈
   - 탭 전환, 마스터 CRUD, 거래 입력, 테이블 렌더링
   ────────────────────────────────────────────────────────── */
const UI = {

  /* ── 공통: 탭 전환 ──────────────────────────────────── */
  showTab(tabId) {
    document.querySelectorAll('.tab-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === tabId);
    });
    document.querySelectorAll('.tab-content').forEach(s => {
      s.classList.toggle('active', s.id === `tab-${tabId}`);
    });
    /* 탭별 렌더 실행 */
    switch (tabId) {
      case 'dashboard':      this.renderDashboard();    break;
      case 'stock-master':   this.renderStockMaster();  break;
      case 'entity-master':  this.renderEntityMaster(); break;
      case 'transaction':    this.renderTransaction();  break;
      case 'tax-basis':      this.renderTaxBasis();     break;
      case 'reserve-ledger': this.renderLedger();       break;
      case 'report':         this.renderReport();       break;
    }
  },

  /* ── 대시보드 ─────────────────────────────────────── */
  renderDashboard() {
    const allBasis = DB.getAll(KEYS.BASIS).filter(b => b.qty > 0);

    /* 포트폴리오 요약 */
    const totalAcct       = allBasis.reduce((s, b) => s + b.acct_book_value, 0);
    const totalTaxMoving  = allBasis.reduce((s, b) => s + b.moving_avg_cost * b.qty, 0);
    const totalTaxTotal   = allBasis.reduce((s, b) => s + b.total_avg_cost  * b.qty, 0);

    document.getElementById('stat-positions').textContent       = fmt.num(allBasis.length) + '건';
    document.getElementById('stat-acct-total').textContent      = fmt.money(totalAcct);
    document.getElementById('stat-tax-total-moving').textContent = fmt.money(totalTaxMoving);
    document.getElementById('stat-tax-total-total').textContent  = fmt.money(totalTaxTotal);

    /* 유보 요약 테이블 */
    const resTbody = document.getElementById('reserve-summary-body');
    if (allBasis.length === 0) {
      resTbody.innerHTML = `<tr><td colspan="4" style="color:var(--gray-400);text-align:center;padding:.75rem">보유 포지션 없음</td></tr>`;
    } else {
      resTbody.innerHTML = allBasis.map(b => {
        const entity = DB.findById(KEYS.ENTITY, b.entity_id, 'entity_id');
        const stock  = DB.findById(KEYS.STOCK,  b.stock_code, 'stock_code');
        const cls    = b.reserve_bal < -0.5 ? 'reserve-negative'
                     : b.reserve_bal >  0.5 ? 'reserve-positive'
                     : 'reserve-zero';
        const type   = b.reserve_bal < -0.5 ? '△유보(이익유예)'
                     : b.reserve_bal >  0.5 ? '유보(손실유예)'
                     : '-';
        return `<tr>
          <td>${entity ? entity.entity_name : b.entity_id}</td>
          <td>${stock ? stock.stock_name : b.stock_code}</td>
          <td class="${cls}">${fmt.money(b.reserve_bal)}</td>
          <td>${type}</td>
        </tr>`;
      }).join('');
    }

    /* Red Flag 검증 */
    const flags = ValidationEngine.checkAll();
    const flagPanel  = document.getElementById('flag-panel');
    const flagBadge  = document.getElementById('flag-badge');
    const cardFlags  = document.getElementById('card-flags');

    if (flags.length === 0) {
      flagPanel.innerHTML = `<p class="no-flag">&#10003; 모든 포지션이 항등식을 충족합니다.</p>`;
      flagBadge.textContent = '검증 OK';
      flagBadge.className   = 'flag-badge ok';
      cardFlags.classList.remove('has-flag');
    } else {
      flagPanel.innerHTML = flags.map(f => {
        const entity = DB.findById(KEYS.ENTITY, f.entity_id, 'entity_id');
        const stock  = DB.findById(KEYS.STOCK,  f.stock_code, 'stock_code');
        return `<div class="flag-item">
          <div class="flag-title">&#9888; 항등식 불일치 - ${stock ? stock.stock_name : f.stock_code} / ${entity ? entity.entity_name : f.entity_id}</div>
          <div class="flag-detail">
            차이: ${fmt.money(f.diff)} &nbsp;|&nbsp;
            세무장부가(이동): ${fmt.money(f.detail.tax_moving)} &nbsp;|&nbsp;
            회계장부가+유보: ${fmt.money(f.detail.acct_book + f.detail.reserve_bal)}
          </div>
        </div>`;
      }).join('');
      flagBadge.textContent = `⚠ ${flags.length}건 오류`;
      flagBadge.className   = 'flag-badge';
      cardFlags.classList.add('has-flag');
    }
    flagBadge.classList.remove('hidden');

    /* 최근 거래 이력 (최신 10건) */
    const txs  = DB.getAll(KEYS.TX).slice(-10).reverse();
    const tbody = document.getElementById('recent-tx-body');
    tbody.innerHTML = txs.length === 0
      ? `<tr><td colspan="8" style="text-align:center;color:var(--gray-400);padding:1rem">거래 없음</td></tr>`
      : txs.map(t => this._txRow(t)).join('');
  },

  /* ── 주식 마스터 ──────────────────────────────────── */
  renderStockMaster() {
    const tbody  = document.getElementById('stock-master-body');
    const stocks = DB.getAll(KEYS.STOCK);
    tbody.innerHTML = stocks.length === 0
      ? `<tr><td colspan="7" style="text-align:center;color:var(--gray-400);padding:1rem">종목 없음</td></tr>`
      : stocks.map(s => `<tr>
          <td class="col-check">
            <input type="checkbox" class="row-check" value="${s.stock_code}"
                   onchange="UI.updateStockBulkBar()" />
          </td>
          <td><strong>${s.stock_code}</strong></td>
          <td>${s.stock_name}</td>
          <td>${s.market_type}</td>
          <td style="font-family:monospace">${s.isin || '-'}</td>
          <td>${s.asset_classification === 'FVOCI' ? 'FVOCI' : 'FVPL'}</td>
          <td>
            <button class="btn-ghost" onclick="UI.openStockForm('${s.stock_code}')">수정</button>
            &nbsp;
            <button class="btn-danger" onclick="UI.deleteStock('${s.stock_code}')">삭제</button>
          </td>
        </tr>`).join('');
    this.updateStockBulkBar();
  },

  /* 전체 선택 / 해제 */
  toggleAllStocks(masterCb) {
    document.querySelectorAll('.row-check').forEach(cb => { cb.checked = masterCb.checked; });
    this.updateStockBulkBar();
  },

  /* 선택 개수에 따라 일괄삭제 바 표시/숨김 */
  updateStockBulkBar() {
    const checked = document.querySelectorAll('.row-check:checked');
    const bar     = document.getElementById('stock-bulk-bar');
    const cnt     = document.getElementById('stock-sel-count');
    const all     = document.getElementById('stock-check-all');
    const total   = document.querySelectorAll('.row-check').length;

    if (checked.length > 0) {
      bar.classList.remove('hidden');
      cnt.textContent = `${checked.length}건 선택됨`;
    } else {
      bar.classList.add('hidden');
    }
    /* 전체선택 체크박스 indeterminate 처리 */
    if (all) {
      all.indeterminate = checked.length > 0 && checked.length < total;
      all.checked = total > 0 && checked.length === total;
    }
  },

  /* 선택 항목 일괄 삭제 */
  deleteSelectedStocks() {
    const codes = [...document.querySelectorAll('.row-check:checked')].map(cb => cb.value);
    if (!codes.length) return;
    if (!confirm(`선택한 종목 ${codes.length}건을 삭제하시겠습니까?`)) return;
    codes.forEach(c => DB.delete(KEYS.STOCK, c, 'stock_code'));
    this.renderStockMaster();
    this.toast(`${codes.length}건 삭제되었습니다.`, 'info');
  },

  /* ── 여러 종목 일괄 추가 ──────────────────────────────────── */
  openBulkStockForm() {
    this.openModal('여러 종목 일괄 추가', `
      <div style="max-height:55vh;overflow-y:auto">
        <table class="bulk-stock-table">
          <thead>
            <tr>
              <th style="width:200px">종목명</th>
              <th style="width:90px">종목코드</th>
              <th style="width:90px">시장구분</th>
              <th style="width:130px">ISIN</th>
              <th style="width:90px">자산분류</th>
              <th class="col-del"></th>
            </tr>
          </thead>
          <tbody id="bulk-stock-tbody"></tbody>
        </table>
      </div>
      <div class="bulk-add-footer">
        <button type="button" class="btn-outline" style="border-color:var(--accent);color:var(--accent)"
                onclick="UI._addBulkRow()">+ 행 추가</button>
        <div style="display:flex;align-items:center;gap:0.75rem">
          <span id="bulk-result-msg" class="bulk-result-msg"></span>
          <button type="button" class="btn-outline" style="border-color:var(--gray-400);color:var(--gray-700)"
                  onclick="UI.closeModal()">취소</button>
          <button type="button" class="btn-primary" onclick="UI.saveBulkStocks()">저장</button>
        </div>
      </div>
    `, true);

    /* 초기 3행 */
    for (let i = 0; i < 3; i++) this._addBulkRow();
  },

  /* 일괄 추가 테이블에 행 추가 */
  _addBulkRow() {
    const tbody = document.getElementById('bulk-stock-tbody');
    if (!tbody) return;
    const id  = `br${Date.now()}${Math.random().toString(36).slice(2, 5)}`;
    const tr  = document.createElement('tr');
    tr.id     = `bulk-row-${id}`;
    tr.innerHTML = `
      <td style="position:relative">
        <input class="form-input" id="bsr-name-${id}"
               placeholder="종목명 또는 종목코드" autocomplete="off" spellcheck="false" />
        <ul id="bsr-sug-${id}" class="stock-suggest" style="display:none;min-width:240px"></ul>
      </td>
      <td>
        <input class="form-input" id="bsr-code-${id}" placeholder="자동입력"
               readonly maxlength="10" />
      </td>
      <td>
        <select class="form-input" id="bsr-mkt-${id}">
          <option value="KOSPI">KOSPI</option>
          <option value="KOSDAQ">KOSDAQ</option>
          <option value="KONEX">KONEX</option>
        </select>
      </td>
      <td>
        <input class="form-input" id="bsr-isin-${id}" placeholder="선택사항" maxlength="20" />
      </td>
      <td>
        <select class="form-input" id="bsr-asset-${id}">
          <option value="FVPL">FVPL</option>
          <option value="FVOCI">FVOCI</option>
        </select>
      </td>
      <td class="col-del">
        <button type="button" class="btn-ghost"
                onclick="document.getElementById('bulk-row-${id}').remove()"
                style="color:var(--danger);font-size:1rem;padding:0.1rem 0.4rem">×</button>
      </td>
    `;
    tbody.appendChild(tr);
    this._initBulkRowAC(id);
  },

  /* 행별 자동완성 초기화 */
  _initBulkRowAC(id) {
    const inp      = document.getElementById(`bsr-name-${id}`);
    const suggest  = document.getElementById(`bsr-sug-${id}`);
    const codeEl   = document.getElementById(`bsr-code-${id}`);
    const marketEl = document.getElementById(`bsr-mkt-${id}`);
    const isinEl   = document.getElementById(`bsr-isin-${id}`);
    if (!inp) return;

    let curItems = [], activeIdx = -1;

    const fill = (db) => {
      inp.value = db.name;
      inp.classList.add('ac-selected');
      codeEl.value   = db.code;
      marketEl.value = db.market;
      isinEl.value   = db.isin || '';
      isinEl.placeholder = db.isin ? '' : '선택사항';
      hideList();
    };

    const hideList = () => { suggest.style.display = 'none'; activeIdx = -1; };

    const highlight = (str, q) => {
      if (!q) return str;
      const idx = str.toLowerCase().indexOf(q.toLowerCase());
      if (idx < 0) return str;
      return str.slice(0, idx) + `<mark>${str.slice(idx, idx + q.length)}</mark>` + str.slice(idx + q.length);
    };

    const showList = (items, q) => {
      if (!items.length) { hideList(); return; }
      curItems = items; activeIdx = -1;
      suggest.innerHTML = items.map((s, i) =>
        `<li class="stock-suggest-item" data-i="${i}">
           <span class="ssi-name">${highlight(s.name, q)}</span>
           <span class="ssi-meta">${s.code}·${s.market}</span>
         </li>`
      ).join('');
      suggest.style.display = 'block';
      suggest.querySelectorAll('li').forEach(li =>
        li.addEventListener('mousedown', ev => { ev.preventDefault(); fill(curItems[+li.dataset.i]); })
      );
    };

    const updateActive = () =>
      suggest.querySelectorAll('li').forEach((li, i) => li.classList.toggle('ac-active', i === activeIdx));

    inp.addEventListener('input', () => {
      const raw = inp.value.trim();
      inp.classList.remove('ac-selected');
      if (!raw) { codeEl.value = ''; hideList(); return; }
      const q    = raw.toLowerCase();
      const qNum = raw.replace(/\D/g, '');
      const items = STOCK_DB.filter(s =>
        s.name.toLowerCase().includes(q) ||
        s.name.replace(/\s/g,'').toLowerCase().includes(q.replace(/\s/g,'')) ||
        (qNum.length >= 3 && s.code.includes(qNum))
      ).slice(0, 10);
      showList(items, raw);
    });

    inp.addEventListener('keydown', ev => {
      if (suggest.style.display === 'none' || !curItems.length) return;
      if (ev.key === 'ArrowDown') { ev.preventDefault(); activeIdx = Math.min(activeIdx + 1, curItems.length - 1); updateActive(); }
      else if (ev.key === 'ArrowUp')  { ev.preventDefault(); activeIdx = Math.max(activeIdx - 1, 0); updateActive(); }
      else if (ev.key === 'Enter')    { ev.preventDefault(); if (activeIdx >= 0) fill(curItems[activeIdx]); }
      else if (ev.key === 'Escape')   { hideList(); }
      /* Tab → 다음 행의 종목명 입력창으로 이동 */
      else if (ev.key === 'Tab' && !ev.shiftKey) {
        hideList();
        const rows  = [...document.querySelectorAll('#bulk-stock-tbody tr')];
        const myRow = document.getElementById(`bulk-row-${id}`);
        const next  = rows[rows.indexOf(myRow) + 1];
        if (next) { ev.preventDefault(); next.querySelector('input[id^="bsr-name-"]')?.focus(); }
      }
    });

    inp.addEventListener('blur', () => setTimeout(hideList, 150));
  },

  /* 일괄 저장 */
  saveBulkStocks() {
    const rows   = document.querySelectorAll('#bulk-stock-tbody tr');
    let saved = 0, skipped = 0, duped = 0;

    rows.forEach(tr => {
      const id     = tr.id.replace('bulk-row-', '');
      const name   = document.getElementById(`bsr-name-${id}`)?.value.trim();
      const code   = document.getElementById(`bsr-code-${id}`)?.value.trim();
      const market = document.getElementById(`bsr-mkt-${id}`)?.value;
      const isin   = document.getElementById(`bsr-isin-${id}`)?.value.trim();
      const assetClass = document.getElementById(`bsr-asset-${id}`)?.value || 'FVPL';

      if (!name && !code) { skipped++; return; }   /* 빈 행 스킵 */
      if (!name || !code) { skipped++; return; }   /* 불완전 행 스킵 */

      /* 이미 등록된 종목코드면 덮어쓰지 않고 카운트만 */
      if (DB.findById(KEYS.STOCK, code, 'stock_code')) { duped++; return; }

      DB.upsert(KEYS.STOCK, { stock_code: code, stock_name: name, market_type: market, isin: isin || '', asset_classification: assetClass }, 'stock_code');
      saved++;
    });

    const msg = [`저장 ${saved}건`];
    if (duped)   msg.push(`중복 ${duped}건 (미등록)`);
    if (skipped) msg.push(`빈 행 ${skipped}건 무시`);
    document.getElementById('bulk-result-msg').textContent = msg.join(' · ');

    if (saved > 0) {
      this.renderStockMaster();
      this.toast(`${saved}건 등록되었습니다.`, 'success');
      /* 저장된 행 제거 — 중복/빈 행만 남김 */
      setTimeout(() => {
        if (saved > 0) this.closeModal();
      }, 800);
    }
  },

  /* 주식 폼 (추가/수정) ─────────────────────────────────────
     추가 모드: 종목명 타이핑 → 자동완성 제안 → 선택 시 나머지 필드 자동 채움
     수정 모드: 기존 값 직접 편집                              */
  openStockForm(code) {
    const stock  = code ? DB.findById(KEYS.STOCK, code, 'stock_code') : null;
    const isEdit = !!stock;

    this.openModal(isEdit ? '종목 수정' : '종목 추가', `
      <form id="stock-form">
        <div class="form-group ${!isEdit ? 'stock-ac-wrap' : ''}">
          <label class="form-label">종목명</label>
          ${isEdit
            ? `<input class="form-input" name="stock_name" value="${stock.stock_name}" required />`
            : `<input class="form-input" id="sf-name-input"
                      placeholder="종목명 또는 종목코드 입력 (예: 삼성전자, 005930)"
                      autocomplete="off" spellcheck="false" />
               <ul id="sf-suggest" class="stock-suggest" style="display:none"></ul>`
          }
        </div>
        <div class="form-group">
          <label class="form-label">종목코드</label>
          <input class="form-input" id="sf-code" name="stock_code"
                 value="${isEdit ? stock.stock_code : ''}"
                 ${isEdit ? 'readonly' : 'placeholder="종목 선택 후 자동 입력 (미등록 종목은 직접 입력)"'}
                 required maxlength="10" />
        </div>
        <div class="form-group">
          <label class="form-label">시장구분</label>
          <select class="form-input" id="sf-market" name="market_type">
            <option value="KOSPI"  ${isEdit && stock.market_type === 'KOSPI'  ? 'selected' : ''}>KOSPI</option>
            <option value="KOSDAQ" ${isEdit && stock.market_type === 'KOSDAQ' ? 'selected' : ''}>KOSDAQ</option>
            <option value="KONEX"  ${isEdit && stock.market_type === 'KONEX'  ? 'selected' : ''}>KONEX</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">ISIN 코드</label>
          <input class="form-input" id="sf-isin" name="isin"
                 value="${isEdit ? (stock.isin || '') : ''}" maxlength="20"
                 placeholder="선택 사항" />
        </div>
        <div class="form-group">
          <label class="form-label">자산분류</label>
          <select class="form-input" id="sf-asset-class" name="asset_classification">
            <option value="FVPL"  ${!isEdit || stock.asset_classification !== 'FVOCI' ? 'selected' : ''}>FVPL (당기손익-공정가치측정)</option>
            <option value="FVOCI" ${isEdit && stock.asset_classification === 'FVOCI' ? 'selected' : ''}>FVOCI (기타포괄손익-공정가치측정)</option>
          </select>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn-outline" style="border-color:var(--gray-400);color:var(--gray-700)"
                  onclick="UI.closeModal()">취소</button>
          <button type="submit" class="btn-primary">저장</button>
        </div>
      </form>
    `);

    if (!isEdit) this._initStockAutocomplete();

    document.getElementById('stock-form').addEventListener('submit', e => {
      e.preventDefault();
      let stock_code, stock_name, market_type, isin;
      const asset_classification = document.getElementById('sf-asset-class').value;

      if (isEdit) {
        const fd = new FormData(e.target);
        stock_code  = stock.stock_code;
        stock_name  = fd.get('stock_name').trim();
        market_type = fd.get('market_type');
        isin        = fd.get('isin').trim();
      } else {
        stock_name  = document.getElementById('sf-name-input').value.trim();
        stock_code  = document.getElementById('sf-code').value.trim();
        market_type = document.getElementById('sf-market').value;
        isin        = document.getElementById('sf-isin').value.trim();
      }

      if (!stock_name) { this.toast('종목명을 입력하세요.', 'error');   return; }
      if (!stock_code)  { this.toast('종목코드를 입력하세요.', 'error'); return; }

      DB.upsert(KEYS.STOCK, { stock_code, stock_name, market_type, isin, asset_classification }, 'stock_code');
      this.closeModal();
      this.renderStockMaster();
      this.toast('종목이 저장되었습니다.', 'success');
    });
  },

  /* 종목명 자동완성 초기화 — 추가 모드 전용 ─────────────────── */
  _initStockAutocomplete() {
    const inp      = document.getElementById('sf-name-input');
    const suggest  = document.getElementById('sf-suggest');
    const codeEl   = document.getElementById('sf-code');
    const marketEl = document.getElementById('sf-market');
    const isinEl   = document.getElementById('sf-isin');

    let activeIdx  = -1;  // 키보드 포커스 인덱스
    let curItems   = [];  // 현재 표시 중인 종목 배열

    /* 자동완성 목록에서 종목 선택 → 나머지 필드 채우기 */
    const selectItem = (db) => {
      inp.value  = db.name;
      inp.classList.add('ac-selected');
      codeEl.value      = db.code;
      marketEl.value    = db.market;
      isinEl.value      = db.isin || '';
      isinEl.placeholder = db.isin ? '' : '선택 사항 (직접 입력 가능)';
      hideList();
    };

    /* 선택 해제 — 직접 편집 모드로 전환 */
    const deselect = () => {
      inp.classList.remove('ac-selected');
      codeEl.value = '';
      isinEl.value = '';
    };

    /* 제안 목록 숨기기 */
    const hideList = () => {
      suggest.style.display = 'none';
      activeIdx = -1;
    };

    /* 매칭 텍스트 하이라이트 */
    const highlight = (str, q) => {
      if (!q) return str;
      const idx = str.toLowerCase().indexOf(q.toLowerCase());
      if (idx < 0) return str;
      return str.slice(0, idx)
           + `<mark>${str.slice(idx, idx + q.length)}</mark>`
           + str.slice(idx + q.length);
    };

    /* 제안 목록 렌더링 */
    const showList = (items, q) => {
      if (!items.length) { hideList(); return; }
      curItems = items;
      activeIdx = -1;
      suggest.innerHTML = items.map((s, i) =>
        `<li class="stock-suggest-item" data-i="${i}">
           <span class="ssi-name">${highlight(s.name, q)}</span>
           <span class="ssi-meta">${s.code} · ${s.market}</span>
         </li>`
      ).join('');
      suggest.style.display = 'block';

      /* 마우스 클릭 — mousedown 으로 blur 전에 처리 */
      suggest.querySelectorAll('li').forEach(li => {
        li.addEventListener('mousedown', ev => {
          ev.preventDefault();
          selectItem(curItems[+li.dataset.i]);
        });
      });
    };

    /* 활성 항목 강조 업데이트 */
    const updateActive = () => {
      suggest.querySelectorAll('li').forEach((li, i) =>
        li.classList.toggle('ac-active', i === activeIdx)
      );
    };

    /* ── 이벤트 바인딩 ─────────────────────────────── */

    inp.addEventListener('input', () => {
      const raw = inp.value.trim();
      inp.classList.remove('ac-selected');  // 타이핑 시 선택 상태 해제
      if (!raw) { deselect(); hideList(); return; }

      const q    = raw.toLowerCase();
      const qNum = raw.replace(/\D/g, '');  // 숫자만 추출 (코드 검색용)
      const filtered = STOCK_DB.filter(s =>
        s.name.toLowerCase().includes(q) ||
        s.name.replace(/\s/g, '').toLowerCase().includes(q.replace(/\s/g, '')) ||
        (qNum.length >= 3 && s.code.includes(qNum))
      ).slice(0, 12);

      showList(filtered, raw);
    });

    inp.addEventListener('keydown', ev => {
      if (suggest.style.display === 'none' || !curItems.length) return;

      if (ev.key === 'ArrowDown') {
        ev.preventDefault();
        activeIdx = Math.min(activeIdx + 1, curItems.length - 1);
        updateActive();
      } else if (ev.key === 'ArrowUp') {
        ev.preventDefault();
        activeIdx = Math.max(activeIdx - 1, 0);
        updateActive();
      } else if (ev.key === 'Enter') {
        ev.preventDefault();
        if (activeIdx >= 0) selectItem(curItems[activeIdx]);
      } else if (ev.key === 'Escape') {
        hideList();
      }
    });

    /* 포커스 잃으면 목록 닫기 */
    inp.addEventListener('blur', () => setTimeout(hideList, 150));

    /* 입력창 포커스 시 기존 텍스트가 있으면 재검색 */
    inp.addEventListener('focus', () => {
      if (inp.value.trim() && !inp.classList.contains('ac-selected')) {
        inp.dispatchEvent(new Event('input'));
      }
    });
  },

  deleteStock(code) {
    if (!confirm(`종목 ${code}을(를) 삭제하시겠습니까?`)) return;
    DB.delete(KEYS.STOCK, code, 'stock_code');
    this.renderStockMaster();
    this.toast('종목이 삭제되었습니다.', 'info');
  },

  /* ── 엔티티 마스터 ────────────────────────────────── */
  renderEntityMaster() {
    const tbody    = document.getElementById('entity-master-body');
    const entities = DB.getAll(KEYS.ENTITY);
    tbody.innerHTML = entities.length === 0
      ? `<tr><td colspan="7" style="text-align:center;color:var(--gray-400);padding:1rem">엔티티 없음</td></tr>`
      : entities.map(e => `<tr>
          <td><strong>${e.entity_id}</strong></td>
          <td>${e.entity_name}</td>
          <td>${e.company_code}</td>
          <td>${e.fund_code || '-'}</td>
          <td style="font-family:monospace">${e.account_no}</td>
          <td>${e.broker_name}</td>
          <td>
            <button class="btn-ghost" onclick="UI.openEntityForm('${e.entity_id}')">수정</button>
            &nbsp;
            <button class="btn-danger" onclick="UI.deleteEntity('${e.entity_id}')">삭제</button>
          </td>
        </tr>`).join('');
  },

  openEntityForm(id) {
    const e = id ? DB.findById(KEYS.ENTITY, id, 'entity_id') : null;
    this.openModal(e ? '엔티티 수정' : '엔티티 추가', `
      <form id="entity-form">
        <div class="form-group">
          <label class="form-label">엔티티 ID</label>
          <input class="form-input" name="entity_id" value="${e ? e.entity_id : ''}"
                 ${e ? 'readonly' : ''} required maxlength="20" placeholder="예: E001" />
        </div>
        <div class="form-group">
          <label class="form-label">엔티티명</label>
          <input class="form-input" name="entity_name" value="${e ? e.entity_name : ''}" required />
        </div>
        <div class="form-group">
          <label class="form-label">회사코드</label>
          <input class="form-input" name="company_code" value="${e ? e.company_code : ''}" required />
        </div>
        <div class="form-group">
          <label class="form-label">펀드코드 (없으면 공란)</label>
          <input class="form-input" name="fund_code" value="${e ? (e.fund_code || '') : ''}" />
        </div>
        <div class="form-group">
          <label class="form-label">계좌번호</label>
          <input class="form-input" name="account_no" value="${e ? e.account_no : ''}" required />
        </div>
        <div class="form-group">
          <label class="form-label">증권사명</label>
          <input class="form-input" name="broker_name" value="${e ? e.broker_name : ''}" required />
        </div>
        <div class="modal-footer">
          <button type="button" class="btn-outline" style="border-color:var(--gray-400);color:var(--gray-700)" onclick="UI.closeModal()">취소</button>
          <button type="submit" class="btn-primary">저장</button>
        </div>
      </form>
    `);
    document.getElementById('entity-form').addEventListener('submit', ev => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      DB.upsert(KEYS.ENTITY, {
        entity_id:    fd.get('entity_id').trim(),
        entity_name:  fd.get('entity_name').trim(),
        company_code: fd.get('company_code').trim(),
        fund_code:    fd.get('fund_code').trim(),
        account_no:   fd.get('account_no').trim(),
        broker_name:  fd.get('broker_name').trim()
      }, 'entity_id');
      this.closeModal();
      this.renderEntityMaster();
      this.toast('엔티티가 저장되었습니다.', 'success');
    });
  },

  /* 엔티티 삭제 — 연관된 거래·세무원가·유보원장 데이터를 연쇄 삭제(Cascade Delete) */
  deleteEntity(id) {
    const txCount     = DB.find(KEYS.TX,     t => t.entity_id === id).length;
    const basisCount  = DB.find(KEYS.BASIS,  b => b.entity_id === id).length;
    const ledgerCount = DB.find(KEYS.LEDGER, l => l.entity_id === id).length;
    const detail = (txCount || basisCount || ledgerCount)
      ? `\n(거래 ${txCount}건 · 세무원가 ${basisCount}건 · 유보원장 ${ledgerCount}건 포함)`
      : '';

    if (!confirm(
      `해당 엔티티를 삭제하면 관련된 모든 거래 이력 및 세무조정(유보) 데이터가 영구히 삭제됩니다. 정말 삭제하시겠습니까?${detail}`
    )) return;

    DB.saveAll(KEYS.TX,     DB.getAll(KEYS.TX).filter(t => t.entity_id !== id));
    DB.saveAll(KEYS.LEDGER, DB.getAll(KEYS.LEDGER).filter(l => l.entity_id !== id));
    DB.saveAll(KEYS.BASIS,  DB.getAll(KEYS.BASIS).filter(b => b.entity_id !== id));
    DB.delete(KEYS.ENTITY, id, 'entity_id');

    /* 수정 모드 중이던 거래가 삭제된 경우 폼 정리 */
    if (this._editingTxId && !DB.findById(KEYS.TX, this._editingTxId, 'tx_id')) {
      this._exitEditMode();
    }

    this.renderEntityMaster();
    this.renderDashboard();
    this.toast('엔티티 및 관련 데이터가 모두 삭제되었습니다.', 'info');
  },

  /* ── 거래 입력 탭 ────────────────────────────────── */
  renderTransaction() {
    /* 드롭다운 옵션 갱신 */
    this._fillSelect('tx-entity', DB.getAll(KEYS.ENTITY), 'entity_id', 'entity_name');
    this._fillSelect('tx-stock',  DB.getAll(KEYS.STOCK),  'stock_code',
                     s => `${s.stock_code} ${s.stock_name}`);
    this._fillSelect('alltx-filter-entity', DB.getAll(KEYS.ENTITY), 'entity_id', 'entity_name', true);
    this._fillSelect('alltx-filter-stock',  DB.getAll(KEYS.STOCK),  'stock_code',
                     s => `${s.stock_code} ${s.stock_name}`, true);
    this.renderAllTx();
    this.onTxTypeChange();
  },

  /* 거래 유형 변경 시 필드 표시 전환 (숨김 그룹의 필드는 disabled 처리하여
     필수값 검사·FormData 수집에서 자동 제외되도록 함) */
  onTxTypeChange() {
    const type    = document.querySelector('input[name="tx_type"]:checked')?.value || 'BUY';
    const isBuy   = type === 'BUY';
    const isTrade = isBuy || type === 'SELL';
    const isEval  = type === 'EVAL_UP' || type === 'EVAL_DOWN';
    const isDiv   = type === 'STOCK_DIV';
    const isSplit = type === 'STOCK_SPLIT';
    this._toggleFieldGroup('fields-trade',         isTrade, ['tx-qty', 'tx-price', 'tx-comm']);
    this._toggleFieldGroup('fields-fee-treatment', isBuy,   ['fee-treatment-expense', 'fee-treatment-capitalize']);
    this._toggleFieldGroup('fields-eval',          isEval,  ['tx-eval']);
    this._toggleFieldGroup('fields-stockdiv',      isDiv,   ['tx-div-qty']);
    this._toggleFieldGroup('fields-split',         isSplit, ['tx-split-ratio']);
    if (isBuy && !this._editingTxId) this._applyDefaultFeeTreatment();
    this.updatePreview();
  },

  /* 매수 시 수수료 회계처리 기본값 자동 선택: FVPL→비용계상, FVOCI→자산계상
     (수정 모드에서는 저장된 원본 값을 그대로 써야 하므로 호출하지 않음) */
  _applyDefaultFeeTreatment() {
    const stockCode = document.getElementById('tx-stock')?.value;
    if (!stockCode) return;
    const stock   = DB.findById(KEYS.STOCK, stockCode, 'stock_code');
    const isFVOCI = stock?.asset_classification === 'FVOCI';
    const radio   = document.querySelector(`input[name="fee_treatment"][value="${isFVOCI ? 'CAPITALIZE' : 'EXPENSE'}"]`);
    if (radio) radio.checked = true;
  },

  /* 필드 그룹 표시/숨김 + 내부 입력요소 활성/비활성 동기화 */
  _toggleFieldGroup(groupId, show, fieldIds) {
    const group = document.getElementById(groupId);
    if (!group) return;
    group.classList.toggle('hidden', !show);
    fieldIds.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.disabled = !show;
    });
  },

  /* 세무조정 미리보기 실시간 갱신 */
  updatePreview() {
    const form     = document.getElementById('transaction-form');
    if (!form) return;
    const fd       = new FormData(form);
    const type     = fd.get('tx_type');
    const entityId = fd.get('entity_id');
    const stockCode= fd.get('stock_code');
    const preview  = document.getElementById('tax-adj-preview');
    const valPrev  = document.getElementById('validation-preview');

    if (!entityId || !stockCode) {
      preview.innerHTML  = `<p class="preview-placeholder">엔티티와 종목을 선택하면 미리보기가 표시됩니다.</p>`;
      valPrev.innerHTML  = '';
      return;
    }

    const stock  = DB.findById(KEYS.STOCK, stockCode, 'stock_code');
    const entity = DB.findById(KEYS.ENTITY, entityId, 'entity_id');
    const sName  = stock  ? stock.stock_name  : stockCode;
    const eName  = entity ? entity.entity_name : entityId;

    try {
      if (type === 'BUY') {
        const qty   = this._num(fd.get('qty'));
        const price = this._num(fd.get('unit_price'));
        const comm  = this._num(fd.get('commission'));
        const feeTreatment = fd.get('fee_treatment') || 'EXPENSE';
        if (!qty || !price) {
          preview.innerHTML = `<p class="preview-placeholder">수량과 단가를 입력하세요.</p>`;
          valPrev.innerHTML = ''; return;
        }
        const p = TaxEngine.previewBuy({ entity_id: entityId, stock_code: stockCode, qty, unit_price: price, commission: comm, fee_treatment: feeTreatment, _editingTxId: this._editingTxId });

        /* 자산계상 시 수수료는 금융자산 원가에 포함되어 별도 분개 없음 */
        const expenseJournal = feeTreatment === 'EXPENSE' && comm > 0
          ? [{ dr: '수수료비용', cr: '', amt: comm }]
          : [];
        const totalCash = price * qty + comm;

        const feeAdjHtml = p.adjType ? `
          <div class="tax-adj-box ${p.adjType}">
            <div class="tax-adj-title">
              <span class="adj-type ${p.adjType}">${p.adjType}(${p.adjDisp})</span>
              주식수수료
            </div>
            <div class="tax-adj-detail">
              <span>회사: ${feeTreatment === 'CAPITALIZE' ? '자산계상' : '비용계상'} / 세법(${p.isFVOCI ? 'FVOCI' : 'FVPL'}): ${p.isFVOCI ? '자산 인정' : '비용 인정'}</span>
              <strong>${fmt.money(p.feeAdj)}</strong>
            </div>
          </div>` : `
          <p style="font-size:.8rem;color:var(--gray-400);margin:.5rem 0">
            ※ 회사 회계처리(${feeTreatment === 'CAPITALIZE' ? '자산계상' : '비용계상'})와 세법(${p.isFVOCI ? 'FVOCI · 자산 인정' : 'FVPL · 비용 인정'})이 일치하여 세무조정 없음
          </p>`;

        preview.innerHTML = `
          ${this._journalBlock('회계 분개 (취득원가 반영)', [
            { dr: `금융자산 (${sName})`, cr: '', amt: p.acctCost },
            ...expenseJournal,
            { dr: '', cr: '현금 / 예수금', amt: totalCash }
          ])}
          ${feeAdjHtml}
          ${p.rolledBack ? `<p style="font-size:.8rem;color:var(--gray-400);margin:.5rem 0">※ 수정 전(이 거래 미반영) 기초 잔액 기준 — 변동 전 수량 ${fmt.num(p.baseQty)}주, 변동 전 회계장부가 ${fmt.money(p.baseAcctBook)}</p>` : ''}
          <div class="balance-summary">
            <div class="bs-row"><span>회계 취득원가 (${feeTreatment === 'CAPITALIZE' ? '수수료 포함' : '수수료 제외'})</span><span>${fmt.money(p.acctCost)}</span></div>
            <div class="bs-row"><span>세무 취득원가 (${p.isFVOCI ? '수수료 포함' : '수수료 제외'})</span><span>${fmt.money(p.taxCost)}</span></div>
            <div class="bs-row"><span>매수 후 수량</span><span>${fmt.num(p.newQty)}주</span></div>
            <div class="bs-row"><span>이동평균 단가 (갱신, 세무기준)</span><span>${fmt.price(p.newMovingCost)}</span></div>
            <div class="bs-row total"><span>회계 장부가</span><span>${fmt.money(p.newAcctBook)}</span></div>
          </div>
        `;
        valPrev.innerHTML = '';

      } else if (type === 'SELL') {
        const qty   = this._num(fd.get('qty'));
        const price = this._num(fd.get('unit_price'));
        const comm  = this._num(fd.get('commission'));
        if (!qty || !price) {
          preview.innerHTML = `<p class="preview-placeholder">수량과 단가를 입력하세요.</p>`;
          valPrev.innerHTML = ''; return;
        }
        const p = TaxEngine.previewSell({ entity_id: entityId, stock_code: stockCode, qty, unit_price: price, commission: comm, _editingTxId: this._editingTxId });
        if (!p) {
          preview.innerHTML = `<p style="color:var(--danger)">보유 수량 없음</p>`;
          valPrev.innerHTML = ''; return;
        }
        let adjHtml = '';
        if (p.adjType) {
          adjHtml = `
            <div class="tax-adj-box">
              <div class="tax-adj-title">
                <span class="adj-type ${p.adjType}">${p.adjType}(${p.adjType.includes('익금') ? '유보' : '△유보'})</span>
                ${p.adjDesc}
              </div>
              <div class="tax-adj-detail">
                <span>추인 금액</span>
                <strong>${fmt.money(Math.abs(p.reserveToRev))}</strong>
              </div>
              <div class="tax-adj-detail">
                <span>추인 후 유보잔액</span>
                <strong>${fmt.money(p.newReserve)}</strong>
              </div>
            </div>`;
        }
        preview.innerHTML = `
          ${this._journalBlock('회계 분개 (처분손익)', [
            { dr: '현금 / 예수금', cr: '', amt: p.proceeds },
            { dr: '', cr: `금융자산 (${sName})`, amt: p.acctBookSold },
            { dr: p.acctGain >= 0 ? '' : '처분손실', cr: p.acctGain >= 0 ? '처분이익' : '', amt: Math.abs(p.acctGain) }
          ])}
          ${p.rolledBack ? `<p style="font-size:.8rem;color:var(--gray-400);margin:.5rem 0">※ 수정 전(이 거래 미반영) 기초 잔액 기준 — 변동 전 수량 ${fmt.num(p.baseQty)}주</p>` : ''}
          ${adjHtml}
          <div class="balance-summary">
            <div class="bs-row"><span>회계 처분손익</span><span class="${p.acctGain>=0?'reserve-positive':'reserve-negative'}">${fmt.signed(p.acctGain)}</span></div>
            <div class="bs-row"><span>세무 처분손익 (이동평균)</span><span>${fmt.signed(p.taxGainMoving)}</span></div>
            <div class="bs-row"><span>세무 처분손익 (총평균)</span><span>${fmt.signed(p.taxGainTotal)}</span></div>
          </div>
        `;
        valPrev.innerHTML = '';

      } else if (type === 'STOCK_DIV') {
        const divQty = this._num(fd.get('div_qty'));
        if (!divQty) {
          preview.innerHTML = `<p class="preview-placeholder">증가 주수를 입력하세요.</p>`;
          valPrev.innerHTML = ''; return;
        }
        const p = TaxEngine.previewStockDiv({ entity_id: entityId, stock_code: stockCode, qty: divQty, _editingTxId: this._editingTxId });
        if (!p) {
          preview.innerHTML = `<p style="color:var(--danger)">보유 수량 없음</p>`;
          valPrev.innerHTML = ''; return;
        }
        preview.innerHTML = `
          ${p.rolledBack ? `<p style="font-size:.8rem;color:var(--gray-400);margin:.5rem 0">※ 수정 전(이 거래 미반영) 기초 잔액 기준 — 변동 전 수량 ${fmt.num(p.baseQty)}주</p>` : ''}
          <div class="balance-summary">
            <div class="bs-row"><span>증가 주수</span><span>${fmt.num(divQty)}주</span></div>
            <div class="bs-row"><span>변동 후 수량</span><span>${fmt.num(p.newQty)}주</span></div>
            <div class="bs-row"><span>이동평균 단가 (재계산)</span><span>${fmt.price(p.newMoving)}</span></div>
            <div class="bs-row"><span>총평균 단가 (재계산)</span><span>${fmt.price(p.newTotal)}</span></div>
            <div class="bs-row total"><span>회계 장부가 (총액 불변)</span><span>${fmt.money(p.acctBook)}</span></div>
          </div>
          <p style="font-size:.8rem;color:var(--gray-400);margin-top:.5rem">※ 무상증자/주식배당은 회계·세무상 금액 변동 없음 (단가만 재계산, 세무조정 없음)</p>
        `;
        valPrev.innerHTML = '';

      } else if (type === 'STOCK_SPLIT') {
        const ratio = this._num(fd.get('split_ratio'));
        if (!ratio || ratio <= 1) {
          preview.innerHTML = `<p class="preview-placeholder">분할 비율(1 초과)을 입력하세요.</p>`;
          valPrev.innerHTML = ''; return;
        }
        const p = TaxEngine.previewStockSplit({ entity_id: entityId, stock_code: stockCode, split_ratio: ratio, _editingTxId: this._editingTxId });
        if (!p) {
          preview.innerHTML = `<p style="color:var(--danger)">보유 수량 없음</p>`;
          valPrev.innerHTML = ''; return;
        }
        preview.innerHTML = `
          ${p.rolledBack ? `<p style="font-size:.8rem;color:var(--gray-400);margin:.5rem 0">※ 수정 전(이 거래 미반영) 기초 잔액 기준 — 변동 전 수량 ${fmt.num(p.baseQty)}주</p>` : ''}
          <div class="balance-summary">
            <div class="bs-row"><span>분할 비율</span><span>1 : ${ratio}</span></div>
            <div class="bs-row"><span>변동 후 수량</span><span>${fmt.num(p.newQty)}주</span></div>
            <div class="bs-row"><span>이동평균 단가 (재계산)</span><span>${fmt.price(p.newMoving)}</span></div>
            <div class="bs-row"><span>총평균 단가 (재계산)</span><span>${fmt.price(p.newTotal)}</span></div>
            <div class="bs-row total"><span>회계 장부가 (총액 불변)</span><span>${fmt.money(p.acctBook)}</span></div>
          </div>
          <p style="font-size:.8rem;color:var(--gray-400);margin-top:.5rem">※ 액면분할은 회계·세무상 금액 변동 없음 (단가만 비율만큼 재계산, 세무조정 없음)</p>
        `;
        valPrev.innerHTML = '';

      } else {
        /* EVAL_UP / EVAL_DOWN */
        const evalAmt = this._num(fd.get('eval_amount'));
        if (!evalAmt) {
          preview.innerHTML = `<p class="preview-placeholder">평가손익 금액을 입력하세요.</p>`;
          valPrev.innerHTML = ''; return;
        }
        const p       = TaxEngine.previewEval({ entity_id: entityId, stock_code: stockCode, tx_type: type, eval_amount: evalAmt, _editingTxId: this._editingTxId });
        const isFVOCI = p.isFVOCI;
        const drAcct  = type === 'EVAL_UP'
                          ? `금융자산 (${sName})`
                          : (isFVOCI ? '기타포괄손익누계액' : '평가손실');
        const crAcct  = type === 'EVAL_UP'
                          ? (isFVOCI ? '기타포괄손익누계액' : '평가이익')
                          : `금융자산 (${sName})`;

        const adjBoxHtml = isFVOCI ? `
          <div class="tax-adj-box ${p.adjType}">
            <div class="tax-adj-title">
              <span class="adj-type ${p.adjType}">${p.adjType}(${p.disp1})</span>
              ${p.adjDesc}
            </div>
            <div class="tax-adj-detail">
              <span>1차 조정액 (소득처분: 기타 — 유보 변동 없음)</span>
              <strong>${fmt.money(evalAmt)}</strong>
            </div>
          </div>
          <div class="tax-adj-box ${p.adjType2}">
            <div class="tax-adj-title">
              <span class="adj-type ${p.adjType2}">${p.adjType2}(${p.disp2})</span>
              ${p.adjDesc2}
            </div>
            <div class="tax-adj-detail">
              <span>2차 조정액 (양편조정 — 실제 유보 변동)</span>
              <strong>${fmt.money(evalAmt)}</strong>
            </div>
          </div>
        ` : `
          <div class="tax-adj-box ${p.adjType}">
            <div class="tax-adj-title">
              <span class="adj-type ${p.adjType}">${p.adjType}(${p.disp1})</span>
              ${p.adjDesc}
            </div>
            <div class="tax-adj-detail">
              <span>세무조정액</span>
              <strong>${fmt.money(evalAmt)}</strong>
            </div>
            <div class="tax-adj-detail">
              <span>근거</span>
              <span>세법상 임의평가 불인정 (법인세법 §42)</span>
            </div>
          </div>
        `;

        preview.innerHTML = `
          ${this._journalBlock('회계 분개 (평가손익 인식)', [
            { dr: drAcct, cr: '', amt: evalAmt },
            { dr: '', cr: crAcct, amt: evalAmt }
          ])}
          ${p.rolledBack ? `<p style="font-size:.8rem;color:var(--gray-400);margin:.5rem 0">※ 수정 전(이 거래 미반영) 기초 잔액 기준 — 변동 전 회계장부가 ${fmt.money(p.prevAcct)}, 변동 전 유보잔액 ${fmt.money(p.prevReserve)}</p>` : ''}
          ${adjBoxHtml}
          <div class="identity-box">
            <div class="id-formula">항등식: 세무장부가 = 회계장부가 + 유보잔액</div>
            <div class="id-row"><span>회계 장부가 (변동 후)</span><span>${fmt.money(p.newAcct)}</span></div>
            <div class="id-row"><span>유보 잔액 (변동 후)</span><span>${fmt.money(p.newReserve)}</span></div>
            <div class="id-row total"><span>세무 장부가</span><span>${fmt.money(p.newAcct + p.newReserve)}</span></div>
          </div>
        `;
        valPrev.innerHTML = '';
      }
    } catch (err) {
      preview.innerHTML = `<p style="color:var(--danger);font-size:.82rem">${err.message}</p>`;
    }
  },

  /* 거래 저장 */
  /* 현재 선택된 거래유형에 맞는 입력값 수집 (수정/신규 공용) */
  /* 콤마(,) 천단위 구분 문자열이 섞인 입력값을 안전하게 숫자로 변환 */
  _num(str) {
    if (str == null) return 0;
    const cleaned = String(str).replace(/,/g, '').trim();
    const n = parseFloat(cleaned);
    return isNaN(n) ? 0 : n;
  },

  _collectTxFields(fd, type) {
    if (type === 'BUY') {
      return {
        qty:           this._num(fd.get('qty')),
        unit_price:    this._num(fd.get('unit_price')),
        commission:    this._num(fd.get('commission')),
        fee_treatment: fd.get('fee_treatment') || 'EXPENSE'
      };
    } else if (type === 'SELL') {
      return {
        qty:        this._num(fd.get('qty')),
        unit_price: this._num(fd.get('unit_price')),
        commission: this._num(fd.get('commission'))
      };
    } else if (type === 'STOCK_DIV') {
      return { qty: this._num(fd.get('div_qty')) };
    } else if (type === 'STOCK_SPLIT') {
      return { split_ratio: this._num(fd.get('split_ratio')) };
    }
    /* EVAL_UP / EVAL_DOWN */
    return { eval_amount: this._num(fd.get('eval_amount')) };
  },

  /* 입력창 실시간 천 단위 콤마 서식 (숫자 외 문자 제거 후 재포맷) */
  _formatNumberInput(el) {
    const digitsOnly = el.value.replace(/[^0-9]/g, '');
    el.value = digitsOnly ? Number(digitsOnly).toLocaleString('en-US') : '';
  },

  /* 거래 저장 (신규 등록 또는 수정 모드일 경우 기존 거래 ID 기반 업데이트) */
  submitTransaction(e) {
    e.preventDefault();
    const form = e.target;

    /* 활성화(비-disabled)된 필수 필드 누락 검사 — 비활성/숨김 필드는 자동 제외됨 */
    if (!form.checkValidity()) {
      form.reportValidity();
      this.toast('필수 항목을 모두 입력해 주세요.', 'error');
      return;
    }

    const fd        = new FormData(form);
    const type      = fd.get('tx_type');
    const entityId  = fd.get('entity_id');
    const stockCode = fd.get('stock_code');
    const date      = fd.get('tx_date');
    const fields    = this._collectTxFields(fd, type);
    const editingId = this._editingTxId;

    try {
      if (editingId) {
        TaxEngine.updateTransaction(editingId, {
          tx_date: date, entity_id: entityId, stock_code: stockCode, tx_type: type, ...fields
        });
        this.toast('거래가 수정되었습니다. 세무원가가 전체 재계산되었습니다.', 'success');

      } else if (type === 'BUY') {
        TaxEngine.processBuy({ tx_date: date, entity_id: entityId, stock_code: stockCode, ...fields });
        this.toast('매수 처리 완료. 세무원가 갱신됨.', 'success');

      } else if (type === 'SELL') {
        const result = TaxEngine.processSell({ tx_date: date, entity_id: entityId, stock_code: stockCode, ...fields });
        const adjMsg = result.adjType ? ` | ${result.adjType} ${fmt.money(Math.abs(result.reserveReversed))}` : '';
        this.toast(`매도 처리 완료. 회계손익: ${fmt.signed(result.acctGainLoss)}${adjMsg}`, 'success');

      } else if (type === 'STOCK_DIV') {
        TaxEngine.processStockDiv({ tx_date: date, entity_id: entityId, stock_code: stockCode, ...fields });
        this.toast('주식배당/무상증자 처리 완료. 단가 재계산됨 (세무조정 없음).', 'success');

      } else if (type === 'STOCK_SPLIT') {
        TaxEngine.processStockSplit({ tx_date: date, entity_id: entityId, stock_code: stockCode, ...fields });
        this.toast('액면분할 처리 완료. 단가 재계산됨 (세무조정 없음).', 'success');

      } else {
        const stock   = DB.findById(KEYS.STOCK, stockCode, 'stock_code');
        const isFVOCI = stock?.asset_classification === 'FVOCI';
        TaxEngine.processEval({ tx_date: date, entity_id: entityId, stock_code: stockCode, tx_type: type, ...fields });
        const adj = isFVOCI
          ? (type === 'EVAL_UP' ? '익금불산입(기타)+손금산입(△유보)' : '손금불산입(기타)+익금산입(유보)')
          : (type === 'EVAL_UP' ? '익금불산입(△유보)' : '손금불산입(유보)');
        this.toast(`평가 처리 완료. 세무조정: ${adj}`, 'success');
      }

      form.reset();
      this._exitEditMode();
      document.querySelector('input[name="tx_type"][value="BUY"]').checked = true;
      this.onTxTypeChange();
      this.renderAllTx();
      this.renderTaxBasis();
      this.renderDashboard();

    } catch (err) {
      this.toast(err.message, 'error');
    }
  },

  /* 거래 이력 행 클릭/수정 버튼 → 거래입력 탭으로 전환하고 폼에 기존 값 채움 */
  editTransaction(txId) {
    const t = DB.findById(KEYS.TX, txId, 'tx_id');
    if (!t) { this.toast('거래를 찾을 수 없습니다.', 'error'); return; }

    this.showTab('transaction');  /* 드롭다운·테이블 재렌더 (값 채우기 전에 먼저 실행) */

    this._editingTxId = txId;
    const typeRadio = document.querySelector(`input[name="tx_type"][value="${t.tx_type}"]`);
    if (typeRadio) typeRadio.checked = true;
    document.getElementById('tx-date').value   = t.tx_date;
    document.getElementById('tx-entity').value = t.entity_id;
    document.getElementById('tx-stock').value  = t.stock_code;

    this.onTxTypeChange();  /* 필드 그룹 표시/활성 전환 */

    if (t.tx_type === 'BUY' || t.tx_type === 'SELL') {
      document.getElementById('tx-qty').value   = fmt.num(t.qty);
      document.getElementById('tx-price').value = fmt.num(t.unit_price);
      document.getElementById('tx-comm').value  = fmt.num(t.commission || 0);
      if (t.tx_type === 'BUY') {
        const feeRadio = document.querySelector(`input[name="fee_treatment"][value="${t.fee_treatment || 'EXPENSE'}"]`);
        if (feeRadio) feeRadio.checked = true;
      }
    } else if (t.tx_type === 'STOCK_DIV') {
      document.getElementById('tx-div-qty').value = fmt.num(t.qty);
    } else if (t.tx_type === 'STOCK_SPLIT') {
      document.getElementById('tx-split-ratio').value = t.split_ratio;
    } else {
      document.getElementById('tx-eval').value = fmt.num(t.tax_adj_amount);
    }

    const banner     = document.getElementById('tx-edit-banner');
    const bannerText = document.getElementById('tx-edit-banner-text');
    if (bannerText) bannerText.textContent = `거래 ID ${txId} 수정 중 — 저장 시 해당 포지션의 세무원가가 전체 재계산됩니다.`;
    banner?.classList.remove('hidden');
    const btn = document.getElementById('tx-submit-btn');
    if (btn) btn.textContent = '거래 수정 저장';

    this.updatePreview();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },

  /* 수정 모드 취소 */
  cancelEditTransaction() {
    document.getElementById('transaction-form')?.reset();
    this._exitEditMode();
    document.querySelector('input[name="tx_type"][value="BUY"]').checked = true;
    this.onTxTypeChange();
    this.toast('수정이 취소되었습니다.', 'info');
  },

  /* 수정 모드 종료 (배너/버튼 라벨 원복) */
  _exitEditMode() {
    this._editingTxId = null;
    document.getElementById('tx-edit-banner')?.classList.add('hidden');
    const btn = document.getElementById('tx-submit-btn');
    if (btn) btn.textContent = '거래 저장 및 세무조정 실행';
  },

  /* 전체 거래 이력 테이블 (엔티티/종목 필터 적용)
     주의: 드롭다운 옵션 자체는 renderTransaction()에서만 채움 — 여기서 다시 채우면
     필터 select의 onchange 핸들러가 이 함수를 호출할 때 선택값이 초기화되어버림 */
  renderAllTx() {
    this._fillSelect('alltx-filter-entity', DB.getAll(KEYS.ENTITY), 'entity_id', 'entity_name', true);
    this._fillSelect('alltx-filter-stock',  DB.getAll(KEYS.STOCK),  'stock_code',
                     s => `${s.stock_code} ${s.stock_name}`, true);

    const filterEntity = document.getElementById('alltx-filter-entity')?.value || '';
    const filterStock   = document.getElementById('alltx-filter-stock')?.value  || '';

    let txs = DB.getAll(KEYS.TX).slice().reverse();
    if (filterEntity) txs = txs.filter(t => t.entity_id === filterEntity);
    if (filterStock)  txs = txs.filter(t => t.stock_code === filterStock);

    const tbody = document.getElementById('all-tx-body');
    if (!tbody) return;
    tbody.innerHTML = txs.length === 0
      ? `<tr><td colspan="10" style="text-align:center;color:var(--gray-400);padding:1rem">거래 없음</td></tr>`
      : txs.map(t => this._txRowFull(t)).join('');
  },

  /* ── 세무 원가 현황 ─────────────────────────────── */
  renderTaxBasis() {
    this._fillSelect('basis-filter-entity', DB.getAll(KEYS.ENTITY), 'entity_id', 'entity_name', true);
    this._fillSelect('basis-filter-stock',  DB.getAll(KEYS.STOCK),  'stock_code',
                     s => `${s.stock_code} ${s.stock_name}`, true);

    const filterEntity = document.getElementById('basis-filter-entity')?.value || '';
    const filterStock   = document.getElementById('basis-filter-stock')?.value  || '';

    const tbody   = document.getElementById('tax-basis-body');

    let allBasis = DB.getAll(KEYS.BASIS);
    if (filterEntity) allBasis = allBasis.filter(b => b.entity_id === filterEntity);
    if (filterStock)  allBasis = allBasis.filter(b => b.stock_code === filterStock);

    if (allBasis.length === 0) {
      tbody.innerHTML = `<tr><td colspan="11" style="text-align:center;color:var(--gray-400);padding:1rem">데이터 없음</td></tr>`;
      return;
    }

    tbody.innerHTML = allBasis.map(b => {
      const entity  = DB.findById(KEYS.ENTITY, b.entity_id, 'entity_id');
      const stock   = DB.findById(KEYS.STOCK,  b.stock_code, 'stock_code');
      const eName   = entity ? entity.entity_name : b.entity_id;
      const sName   = stock  ? stock.stock_name   : b.stock_code;
      const taxMov  = b.moving_avg_cost * b.qty;
      const taxTot  = b.total_avg_cost  * b.qty;
      const acctPer = b.qty > 0 ? b.acct_book_value / b.qty : 0;

      /* 검증 */
      const vr  = ValidationEngine.check(b.entity_id, b.stock_code);
      const badge = vr.ok
        ? `<span class="badge badge-ok">&#10003; OK</span>`
        : `<span class="badge badge-fail">&#9888; 불일치</span>`;

      /* 유보잔액 색상 */
      const resCls = b.reserve_bal < -0.5 ? 'reserve-negative'
                   : b.reserve_bal >  0.5 ? 'reserve-positive'
                   : 'reserve-zero';

      return `<tr>
        <td>${eName}</td>
        <td><strong>${b.stock_code}</strong><br/><small>${sName}</small></td>
        <td style="text-align:right">${fmt.num(b.qty)}</td>
        <td class="acct-val" style="text-align:right">${fmt.price(acctPer)}</td>
        <td class="acct-val" style="text-align:right">${fmt.money(b.acct_book_value)}</td>
        <td class="moving-val" style="text-align:right">${fmt.price(b.moving_avg_cost)}</td>
        <td class="moving-val" style="text-align:right">${fmt.money(taxMov)}</td>
        <td class="total-val" style="text-align:right">${fmt.price(b.total_avg_cost)}</td>
        <td class="total-val" style="text-align:right">${fmt.money(taxTot)}</td>
        <td class="${resCls}" style="text-align:right">${fmt.money(b.reserve_bal)}</td>
        <td style="text-align:center">${badge}</td>
      </tr>`;
    }).join('');
  },

  /* ── 유보 원장 ───────────────────────────────────── */
  renderLedger() {
    /* 필터 드롭다운 갱신 */
    this._fillSelect('ledger-filter-entity', DB.getAll(KEYS.ENTITY), 'entity_id', 'entity_name', true);
    this._fillSelect('ledger-filter-stock',  DB.getAll(KEYS.STOCK),
                     'stock_code', s => `${s.stock_code} ${s.stock_name}`, true);

    const filterEntity = document.getElementById('ledger-filter-entity')?.value || '';
    const filterStock  = document.getElementById('ledger-filter-stock')?.value  || '';

    let ledger = DB.getAll(KEYS.LEDGER);
    if (filterEntity) ledger = ledger.filter(r => r.entity_id  === filterEntity);
    if (filterStock)  ledger = ledger.filter(r => r.stock_code === filterStock);

    const tbody = document.getElementById('ledger-body');
    tbody.innerHTML = ledger.length === 0
      ? `<tr><td colspan="9" style="text-align:center;color:var(--gray-400);padding:1rem">유보 원장 없음</td></tr>`
      : ledger.map(r => {
          const entity = DB.findById(KEYS.ENTITY, r.entity_id, 'entity_id');
          const stock  = DB.findById(KEYS.STOCK, r.stock_code, 'stock_code');
          const adjCls = r.adj_type === '익금불산입' ? 'badge-buy'
                       : r.adj_type === '익금산입'   ? 'badge-eval-up'
                       : r.adj_type === '손금불산입' ? 'badge-eval-down'
                       : 'badge-sell';
          const resCls = r.reserve_bal < -0.5 ? 'reserve-negative'
                       : r.reserve_bal >  0.5 ? 'reserve-positive'
                       : 'reserve-zero';
          return `<tr>
            <td style="font-family:monospace;font-size:.75rem">${r.ledger_id.substring(0,18)}</td>
            <td>${fmt.date(r.base_date)}</td>
            <td>${entity ? entity.entity_name : r.entity_id}</td>
            <td>${stock ? stock.stock_name : r.stock_code}</td>
            <td><span class="badge ${adjCls}">${r.adj_type}</span></td>
            <td style="text-align:right">${r.reserve_incr > 0 ? fmt.money(r.reserve_incr) : '-'}</td>
            <td style="text-align:right">${r.reserve_decr > 0 ? fmt.money(r.reserve_decr) : '-'}</td>
            <td class="${resCls}" style="text-align:right;font-weight:700">${fmt.money(r.reserve_bal)}</td>
            <td style="font-size:.78rem;color:var(--gray-400)">${r.adj_code}</td>
          </tr>`;
        }).join('');

    /* 합계 */
    const totalIncr = ledger.reduce((s, r) => s + r.reserve_incr, 0);
    const totalDecr = ledger.reduce((s, r) => s + r.reserve_decr, 0);
    const lastBal   = ledger.length > 0 ? ledger[ledger.length - 1].reserve_bal : 0;
    const summary   = document.getElementById('ledger-summary');
    if (summary) {
      summary.innerHTML = `
        <span>유보 발생 합계: <strong>${fmt.money(totalIncr)}</strong></span>
        <span>유보 감소 합계: <strong>${fmt.money(totalDecr)}</strong></span>
        <span>기말 유보 잔액: <strong>${fmt.money(lastBal)}</strong></span>
      `;
    }
  },

  /* ── 모달 ─────────────────────────────────────── */
  openModal(title, bodyHtml, wide = false) {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML    = bodyHtml;
    document.getElementById('modal-overlay').classList.remove('hidden');
    document.querySelector('.modal-box').classList.toggle('modal-wide', wide);
  },

  closeModal() {
    document.getElementById('modal-overlay').classList.add('hidden');
    document.querySelector('.modal-box').classList.remove('modal-wide');
  },

  /* ── 토스트 알림 ──────────────────────────────── */
  toast(msg, type = 'info') {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.className   = `toast ${type}`;
    el.classList.remove('hidden');
    setTimeout(() => el.classList.add('hidden'), 3500);
  },

  /* ── 내부 헬퍼 ────────────────────────────────── */

  /* select 드롭다운 옵션 채우기 */
  _fillSelect(selectId, items, valField, labelFn, keepFirst = false) {
    const sel = document.getElementById(selectId);
    if (!sel) return;
    const prevValue = sel.value;  /* 재빌드 후에도 기존 선택값 유지 (필터 select가 자기 자신의
                                      onchange에서 다시 render→fillSelect를 호출해도 선택이
                                      초기화되지 않도록 함) */
    const firstOpt  = sel.options[0];
    sel.innerHTML   = '';
    if (keepFirst) sel.appendChild(firstOpt);
    items.forEach(item => {
      const opt   = document.createElement('option');
      opt.value   = item[valField];
      opt.text    = typeof labelFn === 'function' ? labelFn(item) : item[labelFn];
      sel.appendChild(opt);
    });
    if (prevValue && [...sel.options].some(o => o.value === prevValue)) {
      sel.value = prevValue;
    }
  },

  /* 회계분개 HTML 블록 생성 */
  _journalBlock(title, rows) {
    const rowHtml = rows.map(r => {
      if (r.dr && !r.cr) {
        return `<div class="journal-row"><span></span><span class="journal-dr">(차) ${r.dr}</span><span style="text-align:right">${fmt.money(r.amt)}</span></div>`;
      } else if (!r.dr && r.cr) {
        return `<div class="journal-row"><span></span><span class="journal-cr">(대) ${r.cr}</span><span style="text-align:right">${fmt.money(r.amt)}</span></div>`;
      }
      return '';
    }).join('');
    return `<div class="journal-entry">
      <div class="journal-title">${title}</div>
      ${rowHtml}
    </div>`;
  },

  /* 거래 유형 뱃지 */
  _txTypeBadge(type) {
    const map = {
      BUY:         ['badge-buy',         '매수'],
      SELL:        ['badge-sell',        '매도'],
      EVAL_UP:     ['badge-eval-up',     '평가이익'],
      EVAL_DOWN:   ['badge-eval-down',   '평가손실'],
      STOCK_DIV:   ['badge-stock-div',   '주식배당/무상증자'],
      STOCK_SPLIT: ['badge-stock-split', '액면분할']
    };
    const [cls, lbl] = map[type] || ['', type];
    return `<span class="badge ${cls}">${lbl}</span>`;
  },

  /* 세무조정 표시 문자열 (소득처분 포함, FVOCI 양편조정 2차 조정도 함께 표시) */
  _adjDisplay(t) {
    if (!t.tax_adj_type) return '-';
    const disp1 = t.tax_adj_disp ? `(${t.tax_adj_disp})` : '';
    let str = `${t.tax_adj_type}${disp1} ${fmt.money(t.tax_adj_amount)}`;
    if (t.tax_adj_type2) {
      const disp2 = t.tax_adj_disp2 ? `(${t.tax_adj_disp2})` : '';
      str += ` / ${t.tax_adj_type2}${disp2} ${fmt.money(t.tax_adj_amount2)}`;
    }
    return str;
  },

  /* 대시보드용 거래 행 */
  _txRow(t) {
    const entity = DB.findById(KEYS.ENTITY, t.entity_id, 'entity_id');
    const stock  = DB.findById(KEYS.STOCK,  t.stock_code, 'stock_code');
    return `<tr>
      <td>${fmt.date(t.tx_date)}</td>
      <td>${entity ? entity.entity_name : t.entity_id}</td>
      <td>${stock  ? stock.stock_name   : t.stock_code}</td>
      <td>${this._txTypeBadge(t.tx_type)}</td>
      <td style="text-align:right">${t.qty > 0 ? fmt.num(t.qty) : '-'}</td>
      <td style="text-align:right">${t.unit_price > 0 ? fmt.price(t.unit_price) : '-'}</td>
      <td style="text-align:right">${t.eval_gain_loss ? fmt.signed(t.eval_gain_loss) : '-'}</td>
      <td style="font-size:.78rem">${this._adjDisplay(t)}</td>
    </tr>`;
  },

  /* 거래 탭용 전체 행 */
  _txRowFull(t) {
    const entity = DB.findById(KEYS.ENTITY, t.entity_id, 'entity_id');
    const stock  = DB.findById(KEYS.STOCK,  t.stock_code, 'stock_code');
    return `<tr class="tx-row-clickable" onclick="UI.editTransaction('${t.tx_id}')" title="클릭하여 이 거래 수정">
      <td>${fmt.date(t.tx_date)}</td>
      <td>${entity ? entity.entity_name : t.entity_id}</td>
      <td>${stock  ? stock.stock_name   : t.stock_code}</td>
      <td>${this._txTypeBadge(t.tx_type)}</td>
      <td style="text-align:right">${t.qty > 0 ? fmt.num(t.qty) : '-'}</td>
      <td style="text-align:right">${t.unit_price > 0 ? fmt.price(t.unit_price) : '-'}</td>
      <td style="text-align:right">${t.commission > 0 ? fmt.money(t.commission) : '-'}</td>
      <td style="text-align:right">${t.eval_gain_loss ? fmt.signed(t.eval_gain_loss) : '-'}</td>
      <td style="font-size:.78rem">${this._adjDisplay(t)}</td>
      <td><button type="button" class="btn-ghost" onclick="event.stopPropagation();UI.editTransaction('${t.tx_id}')">수정</button></td>
    </tr>`;
  }
};

/* ──────────────────────────────────────────────────────────
   보고서 렌더링 (UI 모듈 확장)
   ────────────────────────────────────────────────────────── */
UI.renderReport = function(resetFilter = false) {
  /* 엔티티/종목 필터 드롭다운 옵션 갱신 (기본값 '전체 조회') */
  this._fillSelect('rpt-filter-entity', DB.getAll(KEYS.ENTITY), 'entity_id', 'entity_name', true);
  this._fillSelect('rpt-filter-stock',  DB.getAll(KEYS.STOCK),  'stock_code',
                   s => `${s.stock_code} ${s.stock_name}`, true);

  /* 기간 필터 날짜 읽기 */
  if (resetFilter) {
    document.getElementById('rpt-from').value = '';
    document.getElementById('rpt-to').value   = '';
  }
  const from         = document.getElementById('rpt-from')?.value || '';
  const to           = document.getElementById('rpt-to')?.value   || '';
  const filterEntity = document.getElementById('rpt-filter-entity')?.value || '';
  const filterStock   = document.getElementById('rpt-filter-stock')?.value  || '';

  const inRange = tx => {
    if (from && tx.tx_date < from) return false;
    if (to   && tx.tx_date > to)   return false;
    if (filterEntity && tx.entity_id  !== filterEntity) return false;
    if (filterStock   && tx.stock_code !== filterStock)  return false;
    return true;
  };

  /* 엔티티/종목 필터만 적용 (기간 무관) — 포지션 리포트(④)용 */
  const matchEntityStock = row => {
    if (filterEntity && row.entity_id  !== filterEntity) return false;
    if (filterStock   && row.stock_code !== filterStock)  return false;
    return true;
  };

  /* ① 세무조정 명세서 */
  {
    const rows   = DB.getAll(KEYS.LEDGER).filter(r => inRange({ tx_date: r.base_date, entity_id: r.entity_id, stock_code: r.stock_code }));
    const tbody  = document.getElementById('rpt-tax-adj-body');
    const tfoot  = document.getElementById('rpt-tax-adj-foot');
    let sumIk = 0, sumSon = 0;

    tbody.innerHTML = rows.map(r => {
      const entity  = DB.findById(KEYS.ENTITY, r.entity_id, 'entity_id');
      const stock   = DB.findById(KEYS.STOCK,  r.stock_code, 'stock_code');
      /* 소득처분: 명시적 disp 필드 사용, 과거 데이터는 추론값으로 대체 */
      const disp    = r.disp || (r.adj_type.includes('불산입') ? '유보' : '△유보');
      const adjCls  = `adj-${r.adj_type}`;
      const amt     = r.reserve_incr > 0 ? r.reserve_incr : r.reserve_decr;
      if (r.adj_type === '익금산입' || r.adj_type === '손금불산입') sumIk  += amt;
      else                                                           sumSon += amt;
      return `<tr>
        <td>${entity ? entity.entity_name : r.entity_id}</td>
        <td>${stock  ? stock.stock_name   : r.stock_code}</td>
        <td>${fmt.date(r.base_date)}</td>
        <td class="${adjCls}"><strong>${r.adj_type}</strong></td>
        <td>${r.adj_desc || '-'}</td>
        <td style="text-align:right">${fmt.money(amt)}</td>
        <td>${disp}</td>
      </tr>`;
    }).join('') || `<tr><td colspan="7" style="text-align:center;color:var(--gray-400);padding:1rem">해당 기간 세무조정 없음</td></tr>`;

    tfoot.innerHTML = `<tr>
      <td colspan="5">합계</td>
      <td style="text-align:right">${fmt.money(sumIk + sumSon)}</td>
      <td></td>
    </tr>`;
  }

  /* ② 회계손익 vs 세무손익 비교표 */
  {
    const sells = DB.getAll(KEYS.TX).filter(t => t.tx_type === 'SELL' && inRange(t));
    const tbody = document.getElementById('rpt-gain-loss-body');
    const tfoot = document.getElementById('rpt-gain-loss-foot');
    let sumAcct = 0, sumMov = 0, sumTot = 0, sumAdj = 0;

    tbody.innerHTML = sells.map(t => {
      const entity  = DB.findById(KEYS.ENTITY, t.entity_id, 'entity_id');
      const stock   = DB.findById(KEYS.STOCK,  t.stock_code, 'stock_code');
      const proceeds = t.unit_price * t.qty - (t.commission || 0);
      const acctGL  = t.eval_gain_loss || 0;
      const movGL   = t.tax_gain_moving != null ? t.tax_gain_moving : '-';
      const totGL   = t.tax_gain_total  != null ? t.tax_gain_total  : '-';
      const adjAmt  = t.tax_adj_amount  || 0;
      const adjType = t.tax_adj_type    || '-';
      sumAcct += acctGL;
      if (typeof movGL === 'number') sumMov += movGL;
      if (typeof totGL === 'number') sumTot += totGL;
      sumAdj  += adjAmt;
      const glCls = v => typeof v === 'number' && v < 0 ? 'reserve-negative' : '';
      return `<tr>
        <td>${fmt.date(t.tx_date)}</td>
        <td>${entity ? entity.entity_name : t.entity_id}</td>
        <td>${stock  ? stock.stock_name   : t.stock_code}</td>
        <td style="text-align:right">${fmt.num(t.qty)}</td>
        <td style="text-align:right">${fmt.price(t.unit_price)}</td>
        <td style="text-align:right">${fmt.money(proceeds)}</td>
        <td class="${glCls(acctGL)}" style="text-align:right">${fmt.signed(acctGL)}</td>
        <td class="${glCls(movGL)}"  style="text-align:right">${typeof movGL === 'number' ? fmt.signed(movGL) : '-'}</td>
        <td class="${glCls(totGL)}"  style="text-align:right">${typeof totGL === 'number' ? fmt.signed(totGL) : '-'}</td>
        <td style="text-align:right;font-size:.78rem">${adjType !== '-' ? `${adjType} ${fmt.money(adjAmt)}` : '-'}</td>
      </tr>`;
    }).join('') || `<tr><td colspan="10" style="text-align:center;color:var(--gray-400);padding:1rem">해당 기간 처분 거래 없음</td></tr>`;

    tfoot.innerHTML = `<tr>
      <td colspan="6">합계</td>
      <td style="text-align:right">${fmt.signed(sumAcct)}</td>
      <td style="text-align:right">${fmt.signed(sumMov)}</td>
      <td style="text-align:right">${fmt.signed(sumTot)}</td>
      <td style="text-align:right">${fmt.money(sumAdj)}</td>
    </tr>`;
  }

  /* ③ 기간별 거래내역 */
  {
    const txs   = DB.getAll(KEYS.TX).filter(inRange);
    const tbody = document.getElementById('rpt-period-tx-body');
    tbody.innerHTML = txs.map(t => {
      const entity = DB.findById(KEYS.ENTITY, t.entity_id, 'entity_id');
      const stock  = DB.findById(KEYS.STOCK,  t.stock_code, 'stock_code');
      return `<tr>
        <td>${fmt.date(t.tx_date)}</td>
        <td>${entity ? entity.entity_name : t.entity_id}</td>
        <td>${stock  ? stock.stock_name   : t.stock_code}</td>
        <td>${this._txTypeBadge(t.tx_type)}</td>
        <td style="text-align:right">${t.qty > 0 ? fmt.num(t.qty) : '-'}</td>
        <td style="text-align:right">${t.unit_price > 0 ? fmt.price(t.unit_price) : '-'}</td>
        <td style="text-align:right">${t.commission > 0 ? fmt.money(t.commission) : '-'}</td>
        <td style="text-align:right">${fmt.money(t.acct_cost)}</td>
        <td style="text-align:right">${t.eval_gain_loss ? fmt.signed(t.eval_gain_loss) : '-'}</td>
        <td style="font-size:.78rem">${this._adjDisplay(t)}</td>
      </tr>`;
    }).join('') || `<tr><td colspan="10" style="text-align:center;color:var(--gray-400);padding:1rem">해당 기간 거래 없음</td></tr>`;
  }

  /* ④ 엔티티별 포지션 리포트 */
  {
    const allBasis = DB.getAll(KEYS.BASIS).filter(b => b.qty > 0 && matchEntityStock(b));
    const tbody    = document.getElementById('rpt-position-body');
    const tfoot    = document.getElementById('rpt-position-foot');
    let sumAcct = 0, sumMov = 0, sumTot = 0, sumRes = 0;

    tbody.innerHTML = allBasis.map(b => {
      const entity = DB.findById(KEYS.ENTITY, b.entity_id, 'entity_id');
      const stock  = DB.findById(KEYS.STOCK,  b.stock_code, 'stock_code');
      const acctPer = b.qty > 0 ? b.acct_book_value / b.qty : 0;
      const movVal  = b.moving_avg_cost * b.qty;
      const totVal  = b.total_avg_cost  * b.qty;
      sumAcct += b.acct_book_value;
      sumMov  += movVal;
      sumTot  += totVal;
      sumRes  += b.reserve_bal;
      const resCls = b.reserve_bal < -0.5 ? 'reserve-negative'
                   : b.reserve_bal >  0.5 ? 'reserve-positive'
                   : 'reserve-zero';
      return `<tr>
        <td>${entity ? entity.entity_name : b.entity_id}</td>
        <td>${b.stock_code}</td>
        <td>${stock ? stock.stock_name : b.stock_code}</td>
        <td style="text-align:right">${fmt.num(b.qty)}</td>
        <td class="acct-val"   style="text-align:right">${fmt.price(acctPer)}</td>
        <td class="acct-val"   style="text-align:right">${fmt.money(b.acct_book_value)}</td>
        <td class="moving-val" style="text-align:right">${fmt.price(b.moving_avg_cost)}</td>
        <td class="moving-val" style="text-align:right">${fmt.money(movVal)}</td>
        <td class="total-val"  style="text-align:right">${fmt.price(b.total_avg_cost)}</td>
        <td class="total-val"  style="text-align:right">${fmt.money(totVal)}</td>
        <td class="${resCls}"  style="text-align:right">${fmt.money(b.reserve_bal)}</td>
      </tr>`;
    }).join('') || `<tr><td colspan="11" style="text-align:center;color:var(--gray-400);padding:1rem">보유 포지션 없음</td></tr>`;

    tfoot.innerHTML = `<tr>
      <td colspan="5">합계</td>
      <td style="text-align:right">${fmt.money(sumAcct)}</td>
      <td></td>
      <td style="text-align:right">${fmt.money(sumMov)}</td>
      <td></td>
      <td style="text-align:right">${fmt.money(sumTot)}</td>
      <td style="text-align:right">${fmt.money(sumRes)}</td>
    </tr>`;
  }
};

/* ──────────────────────────────────────────────────────────
   Exporter 모듈 - CSV 다운로드 & 인쇄 기능
   ────────────────────────────────────────────────────────── */
const Exporter = {

  /* 숫자 표시 형식: 천 단위 콤마 + 원, 음수는 빨간색, 0은 "0원" */
  NUM_FMT: '#,##0"원";[Red]-#,##0"원";"0원"',

  /* 날짜 파일명용 (YYYYMMDD) */
  _today() {
    return new Date().toISOString().substring(0, 10).replace(/-/g, '');
  },

  /* ── 공통 엑셀 생성 & 다운로드 헬퍼 ───────────────────────
     headers    : string[]   헤더 행
     matrixData : any[][]    데이터 행렬 (원본 값)
     colWidths  : number[]   열 너비(문자 수 기준), headers와 동일 길이
     numericCols: number[]   숫자 서식을 적용할 열 인덱스(0-base) */
  _downloadExcel(filename, sheetName, headers, matrixData, colWidths = [], numericCols = []) {
    if (!window.XLSX) { UI.toast('SheetJS 라이브러리 로딩 중입니다. 잠시 후 다시 시도하세요.', 'error'); return; }

    const ws = XLSX.utils.aoa_to_sheet([headers, ...matrixData]);

    matrixData.forEach((row, rIdx) => {
      numericCols.forEach(cIdx => {
        const val = row[cIdx];
        if (val === '' || val == null) return;
        const ref = XLSX.utils.encode_cell({ r: rIdx + 1, c: cIdx });
        ws[ref] = { t: 'n', v: Number(val) || 0, z: this.NUM_FMT };
      });
    });

    ws['!cols'] = colWidths.map(w => ({ wch: w }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, sheetName.substring(0, 31));
    XLSX.writeFile(wb, filename);
  },

  /* ── ① 세무조정 명세서 XLSX ─────────────────────────────── */
  taxAdjStatement() {
    const headers = ['엔티티ID', '엔티티명', '종목코드', '종목명',
      '기준일자', '세무조정구분', '조정사유', '조정금액', '소득처분', '조정코드', '관련거래ID'];
    const colWidths   = [12, 18, 12, 18, 12, 14, 24, 16, 12, 12, 14];
    const numericCols = [7];

    const rows = DB.getAll(KEYS.LEDGER).map(r => {
      const entity = DB.findById(KEYS.ENTITY, r.entity_id, 'entity_id');
      const stock  = DB.findById(KEYS.STOCK,  r.stock_code, 'stock_code');
      const amt    = r.reserve_incr > 0 ? r.reserve_incr : r.reserve_decr;
      const disp   = r.disp || (r.adj_type.includes('불산입') ? '유보' : '△유보');
      return [
        r.entity_id,
        entity ? entity.entity_name : '',
        r.stock_code,
        stock  ? stock.stock_name  : '',
        r.base_date,
        r.adj_type,
        r.adj_desc || '',
        amt,
        disp,
        r.adj_code,
        r.ref_tx_id
      ];
    });
    /* 합계 행 */
    const totAmt = DB.getAll(KEYS.LEDGER).reduce((s, r) =>
      s + (r.reserve_incr > 0 ? r.reserve_incr : r.reserve_decr), 0);
    rows.push(['', '', '', '', '', '합계', '', totAmt, '', '', '']);

    this._downloadExcel(`세무조정명세서_${this._today()}.xlsx`, '세무조정명세서', headers, rows, colWidths, numericCols);
  },

  /* ── ② 유보 원장 XLSX ────────────────────────────────────── */
  reserveLedger() {
    const headers = ['관리번호', '기준일자', '엔티티ID', '엔티티명',
      '종목코드', '종목명', '세무조정구분', '소득처분', '조정사유',
      '유보발생액', '유보감소액', '기말유보잔액', '조정코드', '관련거래ID'];
    const colWidths   = [12, 12, 12, 18, 12, 18, 14, 12, 24, 16, 16, 16, 12, 14];
    const numericCols = [9, 10, 11];

    const rows = DB.getAll(KEYS.LEDGER).map(r => {
      const entity = DB.findById(KEYS.ENTITY, r.entity_id, 'entity_id');
      const stock  = DB.findById(KEYS.STOCK,  r.stock_code, 'stock_code');
      const disp   = r.disp || (r.adj_type.includes('불산입') ? '유보' : '△유보');
      return [
        r.ledger_id, r.base_date,
        r.entity_id,  entity ? entity.entity_name : '',
        r.stock_code, stock  ? stock.stock_name   : '',
        r.adj_type, disp, r.adj_desc || '',
        r.reserve_incr, r.reserve_decr, r.reserve_bal,
        r.adj_code, r.ref_tx_id
      ];
    });

    this._downloadExcel(`유보원장_${this._today()}.xlsx`, '유보원장', headers, rows, colWidths, numericCols);
  },

  /* ── ③ 세무원가 현황 XLSX ────────────────────────────────── */
  taxBasis() {
    const headers = [
      '엔티티ID', '엔티티명', '종목코드', '종목명', '잔량(주)',
      '회계 단가(원)', '회계 장부가(원)',
      '이동평균 단가(원)', '이동평균 장부가(원)',
      '총평균 단가(원)', '총평균 장부가(원)',
      '유보잔액(원)', '검증결과', '최종갱신일'
    ];
    const colWidths   = [12, 18, 12, 18, 12, 15, 18, 15, 18, 15, 18, 16, 18, 14];
    const numericCols = [4, 5, 6, 7, 8, 9, 10, 11];

    const rows = DB.getAll(KEYS.BASIS).map(b => {
      const entity  = DB.findById(KEYS.ENTITY, b.entity_id, 'entity_id');
      const stock   = DB.findById(KEYS.STOCK,  b.stock_code, 'stock_code');
      const acctPer = b.qty > 0 ? Math.round(b.acct_book_value / b.qty) : 0;
      const vr      = ValidationEngine.check(b.entity_id, b.stock_code);
      return [
        b.entity_id,  entity ? entity.entity_name : '',
        b.stock_code, stock  ? stock.stock_name   : '',
        b.qty,
        acctPer,              Math.round(b.acct_book_value),
        Math.round(b.moving_avg_cost), Math.round(b.moving_avg_cost * b.qty),
        Math.round(b.total_avg_cost),  Math.round(b.total_avg_cost  * b.qty),
        Math.round(b.reserve_bal),
        vr.ok ? 'OK' : `불일치(${Math.round(vr.diff_moving)}원)`,
        b.updated_at || ''
      ];
    });

    this._downloadExcel(`세무원가현황_${this._today()}.xlsx`, '세무원가현황', headers, rows, colWidths, numericCols);
  },

  /* ── ④ 거래내역 XLSX (useDateFilter: 보고서 탭 기간 필터 사용) */
  transactions(useDateFilter = false) {
    const from = useDateFilter ? (document.getElementById('rpt-from')?.value || '') : '';
    const to   = useDateFilter ? (document.getElementById('rpt-to')?.value   || '') : '';

    const headers = [
      '거래ID', '거래일자', '엔티티ID', '엔티티명',
      '종목코드', '종목명', '거래유형',
      '수량(주)', '단가(원)', '수수료(원)',
      '취득/처분원가(원)', '회계장부가잔액(원)',
      '평가손익(원)', '세무조정구분', '세무조정액(원)',
      '세무처분손익_이동평균(원)', '세무처분손익_총평균(원)'
    ];
    const colWidths   = [12, 12, 12, 18, 12, 18, 12, 12, 15, 14, 16, 18, 15, 14, 16, 20, 20];
    const numericCols = [7, 8, 9, 10, 11, 12, 14, 15, 16];

    const rows = DB.getAll(KEYS.TX)
      .filter(t => {
        if (from && t.tx_date < from) return false;
        if (to   && t.tx_date > to)   return false;
        return true;
      })
      .map(t => {
        const entity = DB.findById(KEYS.ENTITY, t.entity_id, 'entity_id');
        const stock  = DB.findById(KEYS.STOCK,  t.stock_code, 'stock_code');
        const typeMap = {
          BUY: '매수', SELL: '매도', EVAL_UP: '평가이익', EVAL_DOWN: '평가손실',
          STOCK_DIV: '주식배당/무상증자', STOCK_SPLIT: '액면분할'
        };
        return [
          t.tx_id, t.tx_date,
          t.entity_id,  entity ? entity.entity_name : '',
          t.stock_code, stock  ? stock.stock_name   : '',
          typeMap[t.tx_type] || t.tx_type,
          t.qty || '',
          t.unit_price || '',
          t.commission || '',
          Math.round(t.acct_cost || 0),
          Math.round(t.acct_book_value || 0),
          t.eval_gain_loss ? Math.round(t.eval_gain_loss) : '',
          t.tax_adj_type || '',
          t.tax_adj_amount ? Math.round(t.tax_adj_amount) : '',
          t.tax_gain_moving != null ? Math.round(t.tax_gain_moving) : '',
          t.tax_gain_total  != null ? Math.round(t.tax_gain_total)  : ''
        ];
      });

    const suffix = (from || to) ? `_${from || ''}~${to || ''}` : '_전체';
    this._downloadExcel(`거래내역${suffix}_${this._today()}.xlsx`, '거래내역', headers, rows, colWidths, numericCols);
  },

  /* ── ⑤ 엔티티별 포지션 리포트 XLSX ────────────────────────── */
  entityPositions() {
    const headers = [
      '엔티티ID', '엔티티명', '회사코드', '펀드코드',
      '종목코드', '종목명', '잔량(주)',
      '회계 단가(원)', '회계 장부가(원)',
      '이동평균 단가(원)', '이동평균 장부가(원)',
      '총평균 단가(원)', '총평균 장부가(원)',
      '유보잔액(원)', '유보유형'
    ];
    const colWidths   = [12, 18, 12, 12, 12, 18, 12, 15, 18, 15, 18, 15, 18, 16, 18];
    const numericCols = [6, 7, 8, 9, 10, 11, 12, 13];

    const rows = DB.getAll(KEYS.BASIS).filter(b => b.qty > 0).map(b => {
      const entity  = DB.findById(KEYS.ENTITY, b.entity_id, 'entity_id');
      const stock   = DB.findById(KEYS.STOCK,  b.stock_code, 'stock_code');
      const acctPer = b.qty > 0 ? Math.round(b.acct_book_value / b.qty) : 0;
      const resType = b.reserve_bal < -0.5 ? '△유보(이익유예)'
                    : b.reserve_bal >  0.5 ? '유보(손실유예)' : '-';
      return [
        b.entity_id,
        entity ? entity.entity_name  : '',
        entity ? entity.company_code : '',
        entity ? entity.fund_code    : '',
        b.stock_code,
        stock  ? stock.stock_name    : '',
        b.qty,
        acctPer,
        Math.round(b.acct_book_value),
        Math.round(b.moving_avg_cost),
        Math.round(b.moving_avg_cost * b.qty),
        Math.round(b.total_avg_cost),
        Math.round(b.total_avg_cost  * b.qty),
        Math.round(b.reserve_bal),
        resType
      ];
    });

    this._downloadExcel(`포지션리포트_${this._today()}.xlsx`, '포지션리포트', headers, rows, colWidths, numericCols);
  },

  /* ── ⑥ 회계손익 vs 세무손익 비교표 XLSX ─────────────────── */
  gainLossComparison() {
    const headers = [
      '매도일자', '엔티티ID', '엔티티명', '종목코드', '종목명',
      '매도수량(주)', '매도단가(원)', '처분대가(원)',
      '회계처분손익(원)',
      '세무처분손익_이동평균(원)', '세무처분손익_총평균(원)',
      '세무조정구분', '세무조정액(원)', '비고'
    ];
    const colWidths   = [12, 12, 18, 12, 18, 12, 14, 16, 16, 20, 20, 14, 16, 28];
    const numericCols = [5, 6, 7, 8, 9, 10, 12];

    const rows = DB.getAll(KEYS.TX).filter(t => t.tx_type === 'SELL').map(t => {
      const entity  = DB.findById(KEYS.ENTITY, t.entity_id, 'entity_id');
      const stock   = DB.findById(KEYS.STOCK,  t.stock_code, 'stock_code');
      const proceeds = t.unit_price * t.qty - (t.commission || 0);
      const note = t.tax_adj_type
        ? `${t.tax_adj_type} 추인: ${Math.round(t.tax_adj_amount)}원`
        : '유보 없음';
      return [
        t.tx_date,
        t.entity_id,  entity ? entity.entity_name : '',
        t.stock_code, stock  ? stock.stock_name   : '',
        t.qty, t.unit_price,
        Math.round(proceeds),
        Math.round(t.eval_gain_loss || 0),
        t.tax_gain_moving != null ? Math.round(t.tax_gain_moving) : '',
        t.tax_gain_total  != null ? Math.round(t.tax_gain_total)  : '',
        t.tax_adj_type || '',
        t.tax_adj_amount ? Math.round(t.tax_adj_amount) : '',
        note
      ];
    });

    this._downloadExcel(`회계세무손익비교_${this._today()}.xlsx`, '회계세무손익비교', headers, rows, colWidths, numericCols);
  },

  /* ── 인쇄 오버레이 표시 (섹션 ID 또는 테이블 ID 기준) ─── */
  printSection(sectionId) {
    /* 보고서 탭 테이블 ID 매핑 */
    const titleMap = {
      'rpt-tax-adj':     '세무조정 명세서',
      'rpt-gain-loss':   '회계손익 vs 세무손익 비교표',
      'rpt-period-tx':   '기간별 거래내역',
      'rpt-position':    '엔티티별 포지션 리포트',
      'tax-basis':       '세무 원가 현황',
      'reserve-ledger':  '유보 원장'
    };

    const title    = titleMap[sectionId] || sectionId;
    const today    = new Date().toLocaleDateString('ko-KR');
    const overlay  = document.getElementById('print-overlay');
    const content  = document.getElementById('print-content');
    const titleBar = document.getElementById('print-title-bar');

    /* 소스 DOM: 보고서 탭이면 div#rpt-xxx, 다른 탭이면 section#tab-xxx 내 테이블 */
    let sourceEl = document.getElementById(sectionId);
    if (!sourceEl) {
      /* 탭 내부 섹션 */
      const tabSec = document.getElementById(`tab-${sectionId}`);
      sourceEl = tabSec ? tabSec.querySelector('.section-block') : null;
    }

    if (!sourceEl) { UI.toast('출력할 내용을 찾을 수 없습니다.', 'error'); return; }

    /* 인쇄 문서 헤더 + 복사한 테이블 */
    content.innerHTML = `
      <div class="print-doc-header">
        <h2>${title}</h2>
        <div class="print-meta">출력일: ${today} &nbsp;|&nbsp; 상장주식 세무조정 자동화 시스템</div>
      </div>
      ${sourceEl.querySelector('.table-wrap')?.outerHTML || sourceEl.outerHTML}
    `;

    titleBar.textContent = title;
    overlay.classList.remove('hidden');
  }
};

/* ──────────────────────────────────────────────────────────
   BulkUploader 모듈
   흐름: 파일 선택 → 파싱 → 컬럼 매핑 → 미리보기 → 검증 → 실행 → 결과
   ────────────────────────────────────────────────────────── */
const BulkUploader = {

  /* 내부 상태 */
  _rows:    [],   // 파싱된 전체 원본 행 배열
  _columns: [],   // CSV 헤더 컬럼명 배열
  _mapping: {},   // { 내부필드명: 'CSV컬럼명' }

  /* ── 시스템 필드 정의 ────────────────────────────────── */
  FIELDS: [
    { key: 'tx_date',     label: '거래일자',   required: true  },
    { key: 'stock_code',  label: '종목코드',   required: true  },
    { key: 'entity_id',   label: '엔티티ID',   required: false },
    { key: 'tx_type',     label: '거래유형',   required: true  },
    { key: 'qty',         label: '수량',       required: false },
    { key: 'unit_price',  label: '단가',       required: false },
    { key: 'commission',  label: '수수료',     required: false },
    { key: 'eval_amount', label: '평가금액',   required: false },
    { key: 'split_ratio', label: '분할비율',   required: false }
  ],

  /* 거래유형 한글/영문 별칭 → 내부코드 변환 */
  TX_ALIASES: {
    BUY:         ['매수', 'buy', 'b', '1'],
    SELL:        ['매도', 'sell', 's', '2'],
    EVAL_UP:     ['평가이익', 'eval_up', 'evalup', 'up', '3'],
    EVAL_DOWN:   ['평가손실', 'eval_down', 'evaldown', 'down', '4'],
    STOCK_DIV:   ['주식배당', '무상증자', 'stock_div', 'stockdiv', '5'],
    STOCK_SPLIT: ['액면분할', '주식분할', 'stock_split', 'stocksplit', '6']
  },

  /* 컬럼명 한글/영문 별칭 → 내부필드 자동매핑 */
  COL_ALIASES: {
    tx_date:     ['거래일자', '날짜', '일자', 'date', 'tx_date', 'tradedate'],
    stock_code:  ['종목코드', '종목', '코드', 'stock', 'stock_code', 'ticker', 'symbol'],
    entity_id:   ['엔티티', '엔티티id', 'entity', 'entity_id', '계좌'],
    tx_type:     ['거래유형', '거래구분', '유형', '구분', 'type', 'tx_type', 'tradetype'],
    qty:         ['수량', 'qty', 'quantity', '주수', '거래수량', '증가주수'],
    unit_price:  ['단가', '가격', '거래단가', 'price', 'unit_price', 'unitprice'],
    commission:  ['수수료', 'commission', 'fee', '수수료금액'],
    eval_amount: ['평가금액', '평가손익', '평가액', 'eval_amount', 'evalamount', '평가이익', '평가손실금액'],
    split_ratio: ['분할비율', '분할비', 'splitratio', 'split_ratio']
  },

  /* ── 파일 선택 시 진입점 ─────────────────────────────── */
  onFileSelect(file) {
    if (!file) return;
    const ext = file.name.split('.').pop().toLowerCase();
    if (ext === 'csv') {
      this._parseCSV(file);
    } else if (ext === 'xlsx' || ext === 'xls') {
      this._parseXLSX(file);
    } else {
      UI.toast('.csv 또는 .xlsx 파일만 지원합니다.', 'error');
    }
  },

  /* ── CSV 파싱 (PapaParse) ────────────────────────────── */
  _parseCSV(file) {
    if (!window.Papa) { UI.toast('PapaParse 라이브러리 로딩 중입니다. 잠시 후 다시 시도하세요.', 'error'); return; }
    Papa.parse(file, {
      header:           true,
      skipEmptyLines:   true,
      encoding:         'UTF-8',
      complete: results => {
        if (results.errors.length && !results.data.length) {
          UI.toast('CSV 파싱 오류: ' + results.errors[0].message, 'error'); return;
        }
        this._onParsed(file.name, results.data);
      },
      error: err => UI.toast('CSV 읽기 실패: ' + err.message, 'error')
    });
  },

  /* ── Excel 파싱 (SheetJS) ────────────────────────────── */
  _parseXLSX(file) {
    if (!window.XLSX) { UI.toast('SheetJS 라이브러리 로딩 중입니다. 잠시 후 다시 시도하세요.', 'error'); return; }
    const reader = new FileReader();
    reader.onload = e => {
      try {
        const wb = XLSX.read(e.target.result, { type: 'array', cellDates: true });
        const ws = wb.Sheets[wb.SheetNames[0]];  // 첫 번째 시트

        /* 2D 배열로 읽어 헤더 행 자동 탐지
           (제목/설명 행이 데이터 위에 있는 실무 서식 대응) */
        const rawArr = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });

        /* 모든 컬럼 별칭 목록 (소문자, 공백·특수문자 제거) */
        const allAliases = Object.values(this.COL_ALIASES)
          .flat()
          .map(a => a.toLowerCase().replace(/[\s_\-]/g, ''));

        /* 별칭 매칭 개수가 가장 많은 행 = 실제 헤더 행 */
        let headerRowIdx = 0;
        let maxMatches   = 0;
        rawArr.forEach((row, i) => {
          const matches = row.filter(cell =>
            allAliases.includes(String(cell).toLowerCase().replace(/[\s_\-]/g, ''))
          ).length;
          if (matches > maxMatches) { maxMatches = matches; headerRowIdx = i; }
        });

        /* 헤더 행이 전혀 감지되지 않으면 첫 행을 사용 */
        const headers = rawArr[headerRowIdx].map(h => String(h).trim());

        /* 헤더 이후 행을 객체 배열로 변환, 빈 행 제거 */
        const rows = rawArr
          .slice(headerRowIdx + 1)
          .filter(row => row.some(cell => cell !== '' && cell != null))
          .map(row => {
            const obj = {};
            headers.forEach((h, i) => {
              let val = row[i] ?? '';
              /* Date 객체를 YYYY-MM-DD 문자열로 변환 */
              if (val instanceof Date) {
                val = val.toISOString().substring(0, 10);
              }
              obj[h] = val;
            });
            return obj;
          });

        this._onParsed(file.name, rows);
      } catch (err) {
        UI.toast('Excel 파싱 실패: ' + err.message, 'error');
      }
    };
    reader.readAsArrayBuffer(file);
  },

  /* ── 파싱 완료 후 공통 처리 ──────────────────────────── */
  _onParsed(filename, rows) {
    if (!rows.length) { UI.toast('데이터가 없습니다.', 'error'); return; }

    this._rows    = rows;
    this._columns = Object.keys(rows[0]);
    this._mapping = this._autoMap(this._columns);

    /* 파일 정보 표시 */
    document.getElementById('upload-info-bar').innerHTML = `
      <span class="file-name">&#128196; ${filename}</span>
      <span class="file-meta">${rows.length.toLocaleString()}행 · ${this._columns.length}컬럼</span>
    `;

    /* 기본 엔티티 드롭다운 채우기 */
    const sel = document.getElementById('upload-default-entity');
    sel.innerHTML = '<option value="">-- 선택 --</option>';
    DB.getAll(KEYS.ENTITY).forEach(e => {
      sel.innerHTML += `<option value="${e.entity_id}">${e.entity_name}</option>`;
    });
    /* 엔티티가 1개이면 자동 선택 */
    const entities = DB.getAll(KEYS.ENTITY);
    if (entities.length === 1) sel.value = entities[0].entity_id;

    /* 컬럼 매핑 UI */
    this._renderMappingUI();
    /* 미리보기 */
    this._renderPreview();
    /* 카운트 */
    document.getElementById('upload-count-label').textContent = `총 ${rows.length}건 처리 예정`;

    /* 패널 표시 */
    document.getElementById('upload-panel').classList.remove('hidden');
    document.getElementById('upload-dropzone').style.display = 'none';
    document.getElementById('btn-upload-reset').style.display = '';

    /* 이전 결과 초기화 */
    const res = document.getElementById('upload-results');
    res.innerHTML = '';
    res.classList.add('hidden');
  },

  /* ── 컬럼 자동 매핑 ─────────────────────────────────── */
  _autoMap(columns) {
    const mapping = {};
    const lowerCols = columns.map(c => c.toLowerCase().replace(/[\s_-]/g, ''));
    this.FIELDS.forEach(field => {
      const aliases = (this.COL_ALIASES[field.key] || []).map(a => a.toLowerCase().replace(/[\s_-]/g, ''));
      const idx = lowerCols.findIndex(col => aliases.includes(col));
      if (idx >= 0) mapping[field.key] = columns[idx];
    });
    return mapping;
  },

  /* ── 컬럼 매핑 UI 렌더 ──────────────────────────────── */
  _renderMappingUI() {
    const grid = document.getElementById('upload-mapping-grid');
    const optionsHtml = `<option value="">(매핑 안 함)</option>` +
      this._columns.map(c => `<option value="${c}">${c}</option>`).join('');

    grid.innerHTML = this.FIELDS.map(field => {
      const mapped    = this._mapping[field.key] || '';
      const isMapped  = !!mapped;
      const reqMark   = field.required ? '<span style="color:var(--danger)">*</span>' : '';
      return `
        <div class="mapping-row">
          <span class="map-src">${field.label}${reqMark}</span>
          <span class="map-arrow">&#8594;</span>
          <select class="${isMapped ? 'mapped' : 'unmapped'}"
                  data-field="${field.key}"
                  onchange="BulkUploader._onMappingChange(this)">
            ${optionsHtml.replace(`value="${mapped}"`, `value="${mapped}" selected`)}
          </select>
        </div>`;
    }).join('');
  },

  /* 매핑 변경 이벤트 */
  _onMappingChange(sel) {
    const field = sel.dataset.field;
    this._mapping[field] = sel.value;
    sel.className = sel.value ? 'mapped' : 'unmapped';
    this._renderPreview();
  },

  /* ── 미리보기 (상위 5행) ─────────────────────────────── */
  _renderPreview() {
    const previewRows = this._rows.slice(0, 5);
    const wrap        = document.getElementById('upload-preview-table');
    const cols        = this._columns;

    const thead = `<thead><tr>${cols.map(c => {
      /* 매핑된 컬럼 강조 */
      const mappedTo = Object.entries(this._mapping).find(([, v]) => v === c);
      const hl = mappedTo ? `style="background:var(--accent);color:#fff"` : '';
      const sub = mappedTo ? `<br/><small style="opacity:.8">${this.FIELDS.find(f=>f.key===mappedTo[0])?.label||''}</small>` : '';
      return `<th ${hl}>${c}${sub}</th>`;
    }).join('')}</tr></thead>`;

    const tbody = `<tbody>${previewRows.map(row =>
      `<tr>${cols.map(c => `<td>${row[c] ?? ''}</td>`).join('')}</tr>`
    ).join('')}</tbody>`;

    wrap.innerHTML = `<table class="data-table">${thead}${tbody}</table>`;
  },

  /* ── 행 정규화 ───────────────────────────────────────── */
  _normalizeRow(raw, defaultEntityId) {
    const get = field => {
      const col = this._mapping[field];
      return col ? String(raw[col] ?? '').trim() : '';
    };

    /* 거래유형 정규화 */
    const rawType = get('tx_type');
    let txType = null;
    const upperType = rawType.toUpperCase().replace(/[\s_-]/g, '');
    for (const [code, aliases] of Object.entries(this.TX_ALIASES)) {
      if (aliases.map(a => a.toUpperCase().replace(/[\s_-]/g, '')).includes(upperType)) {
        txType = code; break;
      }
    }

    /* 날짜 정규화: YYYY-MM-DD 또는 YYYYMMDD */
    let txDate = get('tx_date');
    if (/^\d{8}$/.test(txDate)) {
      txDate = `${txDate.substring(0,4)}-${txDate.substring(4,6)}-${txDate.substring(6,8)}`;
    }

    return {
      tx_date:     txDate,
      entity_id:   get('entity_id') || defaultEntityId,
      stock_code:  get('stock_code'),
      tx_type:     txType,
      qty:         parseFloat(get('qty'))         || 0,
      unit_price:  parseFloat(get('unit_price'))  || 0,
      commission:  parseFloat(get('commission'))  || 0,
      eval_amount: parseFloat(get('eval_amount')) || 0,
      split_ratio: parseFloat(get('split_ratio')) || 0
    };
  },

  /* ── 행 유효성 검사 ──────────────────────────────────── */
  _validateRow(row, rowIndex) {
    const errors = [];

    /* 날짜 형식 검사 */
    if (!row.tx_date || !/^\d{4}-\d{2}-\d{2}$/.test(row.tx_date)) {
      errors.push('날짜 형식 오류 (YYYY-MM-DD 필요)');
    }

    /* 엔티티 검사 */
    if (!row.entity_id) {
      errors.push('엔티티 없음 (기본 엔티티를 선택하세요)');
    } else if (!DB.findById(KEYS.ENTITY, row.entity_id, 'entity_id')) {
      errors.push(`엔티티 미등록: ${row.entity_id}`);
    }

    /* 종목코드 검사 */
    if (!row.stock_code) {
      errors.push('종목코드 없음');
    } else if (!DB.findById(KEYS.STOCK, row.stock_code, 'stock_code')) {
      errors.push(`종목 미등록: ${row.stock_code}`);
    }

    /* 거래유형 검사 */
    if (!row.tx_type) {
      errors.push('거래유형 인식 불가 (매수/매도/평가이익/평가손실)');
    }

    /* 유형별 수치 검사 */
    if (row.tx_type === 'BUY' || row.tx_type === 'SELL') {
      if (row.qty <= 0)        errors.push('수량 오류 (0 초과 필요)');
      if (row.unit_price <= 0) errors.push('단가 오류 (0 초과 필요)');

      /* 매도 수량 초과 검사 */
      if (row.tx_type === 'SELL' && row.entity_id && row.stock_code) {
        const basis = TaxEngine.getBasis(row.entity_id, row.stock_code);
        if (row.qty > basis.qty) {
          errors.push(`매도 수량(${row.qty}) > 보유(${basis.qty})`);
        }
      }
    } else if (row.tx_type === 'EVAL_UP' || row.tx_type === 'EVAL_DOWN') {
      if (row.eval_amount <= 0) errors.push('평가금액 오류 (0 초과 필요)');
    } else if (row.tx_type === 'STOCK_DIV') {
      if (row.qty <= 0) errors.push('증가 주수 오류 (0 초과 필요)');
    } else if (row.tx_type === 'STOCK_SPLIT') {
      if (row.split_ratio <= 1) errors.push('분할 비율 오류 (1 초과 필요)');
    }

    return errors;
  },

  /* ── 일괄 처리 실행 ──────────────────────────────────── */
  execute() {
    const defaultEntity = document.getElementById('upload-default-entity')?.value || '';
    const btn = document.getElementById('btn-upload-execute');
    btn.disabled    = true;
    btn.textContent = '처리 중...';

    const results = {
      success: [],
      errors:  [],     // { rowIndex, rowData, messages[] }
      skipped: 0
    };

    /* 행 단위 순차 처리 */
    this._rows.forEach((raw, i) => {
      const row      = this._normalizeRow(raw, defaultEntity);
      const rowIndex = i + 2;  // +2 = 헤더(1행) + 0-index 보정

      /* ── 안내 텍스트·빈 행 자동 스킵 ──────────────────────
         종목코드와 거래유형이 모두 비어 있고
         거래일자도 날짜 형식이 아닌 경우 주석/안내 행으로 간주
         예) Row12: "이 행 아래부터는 빈 행에..." → 스킵
         ──────────────────────────────────────────────────── */
      const isCommentRow = !row.stock_code && !row.tx_type &&
        !/^\d{4}-\d{2}-\d{2}$/.test(row.tx_date || '');
      if (isCommentRow) {
        results.skipped++;
        return;
      }

      const errs = this._validateRow(row, rowIndex);
      if (errs.length) {
        results.errors.push({ rowIndex, rowData: row, messages: errs });
        return;
      }

      /* TaxEngine 연결 */
      try {
        if (row.tx_type === 'BUY') {
          TaxEngine.processBuy(row);
        } else if (row.tx_type === 'SELL') {
          TaxEngine.processSell(row);
        } else if (row.tx_type === 'STOCK_DIV') {
          TaxEngine.processStockDiv(row);
        } else if (row.tx_type === 'STOCK_SPLIT') {
          TaxEngine.processStockSplit(row);
        } else {
          TaxEngine.processEval({ ...row, eval_amount: row.eval_amount });
        }
        results.success.push({ rowIndex: i + 2, row });
      } catch (e) {
        results.errors.push({ rowIndex: i + 2, rowData: row, messages: [e.message] });
      }
    });

    btn.disabled    = false;
    btn.textContent = '▶ 일괄 처리 실행';

    /* 결과 표시 */
    this._showResults(results);

    /* 성공이 있으면 거래 이력·대시보드 갱신 */
    if (results.success.length) {
      UI.renderAllTx();
      UI.renderDashboard();
    }
  },

  /* ── 결과 패널 렌더 ──────────────────────────────────── */
  _showResults(results) {
    const total    = this._rows.length;
    const succCnt  = results.success.length;
    const errCnt   = results.errors.length;

    /* 오류 목록 HTML */
    const errListHtml = errCnt > 0 ? `
      <div class="error-list" style="margin-top:.75rem">
        <div class="error-list-header">오류 목록 (${fmt.num(errCnt)}건)</div>
        ${results.errors.map(e => `
          <div class="error-item">
            <span class="ei-row">${e.rowIndex}행</span>
            <span class="ei-type">${e.rowData.tx_type || '?'}</span>
            <span class="ei-msg">${e.messages.join(' · ')}</span>
          </div>`).join('')}
      </div>` : '';

    const panel = document.getElementById('upload-results');
    panel.innerHTML = `
      <div class="result-summary">
        <div class="result-stat total">
          <span class="rs-num">${fmt.num(total)}</span>
          <span class="rs-label">전체</span>
        </div>
        <div class="result-stat success">
          <span class="rs-num">${fmt.num(succCnt)}</span>
          <span class="rs-label">성공</span>
        </div>
        <div class="result-stat error">
          <span class="rs-num">${fmt.num(errCnt)}</span>
          <span class="rs-label">실패</span>
        </div>
      </div>
      ${succCnt > 0 ? `<p style="color:var(--success);font-weight:600;font-size:.85rem">
        &#10003; ${fmt.num(succCnt)}건 처리 완료 · 세무조정 및 유보원장 자동 반영됨</p>` : ''}
      ${errListHtml}
    `;
    panel.classList.remove('hidden');

    /* 전체 성공 시 토스트 */
    if (errCnt === 0) {
      UI.toast(`${succCnt}건 일괄 처리 완료!`, 'success');
    } else if (succCnt > 0) {
      UI.toast(`${succCnt}건 성공 / ${errCnt}건 실패`, 'info');
    } else {
      UI.toast('모든 행 처리 실패. 오류 목록을 확인하세요.', 'error');
    }
  },

  /* ── 업로드 영역 초기화 ──────────────────────────────── */
  reset() {
    this._rows    = [];
    this._columns = [];
    this._mapping = {};
    document.getElementById('upload-panel').classList.add('hidden');
    document.getElementById('upload-dropzone').style.display = '';
    document.getElementById('btn-upload-reset').style.display = 'none';
    document.getElementById('upload-file-input').value = '';
  },

  /* ── 템플릿 CSV 다운로드 ─────────────────────────────── */
  downloadTemplate() {
    const BOM    = '\uFEFF';
    const header = '거래일자,엔티티ID,종목코드,거래유형,수량,단가,수수료,평가금액,분할비율';
    const examples = [
      '2026-01-15,E001,005930,매수,100,70000,35000,,',
      '2026-03-10,E001,005930,매수,50,75000,18750,,',
      '2026-12-31,E001,005930,평가이익,,,, 750000,',
      '2027-02-20,E001,005930,매도,150,80000,60000,,',
      '2026-02-01,E002,000660,매수,200,150000,150000,,',
      '2026-12-31,E002,000660,평가손실,,,,2000000,',
      '2027-03-05,E001,005930,주식배당,10,,,,',
      '2027-04-01,E001,005930,액면분할,,,,,5'
    ];
    const content = BOM + [header, ...examples].join('\r\n');
    const blob    = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url     = URL.createObjectURL(blob);
    const a       = Object.assign(document.createElement('a'), { href: url, download: '거래업로드_템플릿.csv' });
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  /* ── 이벤트 바인딩 (init에서 호출) ─────────────────────── */
  bindEvents() {
    const fileInput = document.getElementById('upload-file-input');
    const dropzone  = document.getElementById('upload-dropzone');

    /* 파일 선택 */
    fileInput?.addEventListener('change', e => {
      if (e.target.files[0]) this.onFileSelect(e.target.files[0]);
    });

    /* 드래그 오버 */
    dropzone?.addEventListener('dragover', e => {
      e.preventDefault();
      dropzone.classList.add('drag-over');
    });
    dropzone?.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));

    /* 드롭 */
    dropzone?.addEventListener('drop', e => {
      e.preventDefault();
      dropzone.classList.remove('drag-over');
      const file = e.dataTransfer.files[0];
      if (file) this.onFileSelect(file);
    });

    /* 드롭존 클릭 → 파일 선택 대화상자 */
    dropzone?.addEventListener('click', e => {
      if (e.target.closest('label')) return;  // label 클릭은 input으로 위임
      fileInput?.click();
    });
  }
};

/* ──────────────────────────────────────────────────────────
   샘플 데이터 초기화
   시나리오:
     삼성전자: 매수(2회) → 기말평가이익 → 매도(전량) [유보 발생·소멸 완전 주기]
     SK하이닉스: 매수(1회) → 기말평가손실 [유보 잔액 남은 상태]
   ────────────────────────────────────────────────────────── */
function initSampleData() {
  /* 주식 마스터 (SK하이닉스는 FVOCI 분류 시연용) */
  DB.saveAll(KEYS.STOCK, [
    { stock_code: '005930', stock_name: '삼성전자',  market_type: 'KOSPI', isin: 'KR7005930003', asset_classification: 'FVPL' },
    { stock_code: '000660', stock_name: 'SK하이닉스', market_type: 'KOSPI', isin: 'KR7000660001', asset_classification: 'FVOCI' }
  ]);

  /* 엔티티 마스터 (회사 + 펀드 복합 키 구조 시연) */
  DB.saveAll(KEYS.ENTITY, [
    {
      entity_id:    'E001',
      entity_name:  'A주식회사 자체계좌',
      company_code: 'ACORP',
      fund_code:    '',
      account_no:   '123-456-78',
      broker_name:  '삼성증권'
    },
    {
      entity_id:    'E002',
      entity_name:  'A주식회사 B성장펀드',
      company_code: 'ACORP',
      fund_code:    'FUND_B',
      account_no:   '987-654-32',
      broker_name:  '미래에셋'
    }
  ]);

  /* ── 삼성전자 시나리오 (E001) ─────────────────────
     1차 매수: 2025-01-15, 100주 @ 70,000원 + 수수료 35,000
     2차 매수: 2025-03-10,  50주 @ 75,000원 + 수수료 18,750
     기말 평가이익: 2025-12-31, 750,000원
     전량 매도: 2026-02-20, 150주 @ 80,000원 + 수수료 60,000
     ──────────────────────────────────────────────── */
  TaxEngine.processBuy({
    tx_date: '2025-01-15', entity_id: 'E001', stock_code: '005930',
    qty: 100, unit_price: 70000, commission: 35000
  });
  TaxEngine.processBuy({
    tx_date: '2025-03-10', entity_id: 'E001', stock_code: '005930',
    qty: 50, unit_price: 75000, commission: 18750
  });
  TaxEngine.processEval({
    tx_date: '2025-12-31', entity_id: 'E001', stock_code: '005930',
    tx_type: 'EVAL_UP', eval_amount: 750000
  });
  TaxEngine.processSell({
    tx_date: '2026-02-20', entity_id: 'E001', stock_code: '005930',
    qty: 150, unit_price: 80000, commission: 60000
  });

  /* ── SK하이닉스 시나리오 (E002, FVOCI 분류) ───────
     매수: 2025-02-01, 200주 @ 150,000원 + 수수료 150,000
     기말 평가손실: 2025-12-31, 2,000,000원
     → FVOCI 양편조정: 손금불산입(기타) + 익금산입(유보) 2,000,000원
     ──────────────────────────────────────────────── */
  TaxEngine.processBuy({
    tx_date: '2025-02-01', entity_id: 'E002', stock_code: '000660',
    qty: 200, unit_price: 150000, commission: 150000
  });
  TaxEngine.processEval({
    tx_date: '2025-12-31', entity_id: 'E002', stock_code: '000660',
    tx_type: 'EVAL_DOWN', eval_amount: 2000000
  });
}

/* ──────────────────────────────────────────────────────────
   앱 초기화
   ────────────────────────────────────────────────────────── */
function init() {
  /* 탭 클릭 이벤트 */
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => UI.showTab(btn.dataset.tab));
  });

  /* 거래 폼 제출 이벤트 */
  document.getElementById('transaction-form')?.addEventListener('submit', e => {
    UI.submitTransaction(e);
  });

  /* 데이터 전체 초기화 버튼 */
  document.getElementById('btn-reset-data')?.addEventListener('click', () => {
    if (!confirm('모든 데이터를 초기화하고 샘플 데이터를 다시 불러오시겠습니까?\n(현재 입력된 데이터는 모두 삭제됩니다)')) return;
    Object.values(KEYS).forEach(k => DB.clear(k));
    initSampleData();
    localStorage.setItem(KEYS.INIT, '1');
    UI.showTab('dashboard');
    UI.toast('데이터가 초기화되었습니다.', 'success');
  });

  /* 모달 오버레이 클릭 시 닫기 */
  document.getElementById('modal-overlay')?.addEventListener('click', e => {
    if (e.target.id === 'modal-overlay') UI.closeModal();
  });

  /* CSV 업로더 이벤트 바인딩 */
  BulkUploader.bindEvents();

  /* Top 버튼 — 300px 이상 스크롤 시 표시 */
  const topBtn = document.getElementById('top-btn');
  window.addEventListener('scroll', () => {
    topBtn?.classList.toggle('hidden', window.scrollY < 300);
  }, { passive: true });

  /* 최초 실행 시 샘플 데이터 삽입 */
  if (!localStorage.getItem(KEYS.INIT)) {
    initSampleData();
    localStorage.setItem(KEYS.INIT, '1');
  }

  /* 초기 화면: 대시보드 */
  UI.showTab('dashboard');
}

/* DOM 로드 완료 후 실행 */
document.addEventListener('DOMContentLoaded', init);
