import { createElement } from 'react';
import { Modal, message } from 'antd';
import { getPayment, mockPayFail, mockPaySuccess, payOrder } from '../api/order';
import { formatPrice } from './format';

const POLL_INTERVAL_MS = 1000;
const MAX_POLL_ATTEMPTS = 10;

function sleep(ms) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function openMockCashier({ tradeNo, amount }) {
  return new Promise((resolve) => {
    Modal.confirm({
      title: '模拟收银台',
      content: createElement(
        'div',
        null,
        createElement('p', null, `交易号：${tradeNo}`),
        createElement('p', null, `支付金额：${formatPrice(amount)}`),
        createElement('p', null, '请选择模拟支付结果，提交后系统会异步回调并更新订单状态。'),
      ),
      okText: '支付成功',
      cancelText: '支付失败/取消',
      centered: true,
      onOk: () => resolve('success'),
      onCancel: () => resolve('fail'),
    });
  });
}

async function pollPayment(tradeNo) {
  for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt += 1) {
    await sleep(POLL_INTERVAL_MS);
    const payment = await getPayment(tradeNo);
    if (payment.status === 'SUCCESS' || payment.status === 'FAILED') {
      return payment;
    }
  }
  return { tradeNo, status: 'PENDING' };
}

export async function startMockPayment(orderId) {
  const paymentRequest = await payOrder(orderId);
  const cashierResult = await openMockCashier(paymentRequest);

  if (cashierResult === 'success') {
    await mockPaySuccess(paymentRequest.tradeNo);
    message.info('已提交支付成功结果，正在确认支付状态...');
  } else {
    await mockPayFail(paymentRequest.tradeNo);
    message.info('已提交支付失败结果，正在确认支付状态...');
  }

  const payment = await pollPayment(paymentRequest.tradeNo);

  if (payment.status === 'SUCCESS') {
    message.success('支付成功');
  } else if (payment.status === 'FAILED') {
    message.warning('支付失败，订单仍待支付，可重新发起支付');
  } else {
    message.warning('支付确认中，请稍后在订单列表查看');
  }

  return payment;
}
