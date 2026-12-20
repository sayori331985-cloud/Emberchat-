import { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  Check,
  Coins,
  Cpu,
  CreditCard,
  Crown,
  Lock,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import {
  AI_MODELS,
  AIModelId,
  AIModelSpec,
  DEFAULT_AI_MODEL_ID,
  RECHARGE_PLANS,
  RechargePlan,
  getAIModelSpec,
} from '../lib/aiModels';
import { getMongoToken } from '../lib/mongoClient';
import { UserWallet, WalletTransaction } from '../types';

interface PaymentConfig {
  razorpayReady: boolean;
  paytmReady: boolean;
  razorpayKeyId: string;
  paytmMid: string;
  paytmWebsite: string;
}

type PaymentGatewayChoice = 'razorpay' | 'paytm' | 'sandbox';

interface PlansWalletViewProps {
  isSignedIn: boolean;
  userId?: string;
  userEmail?: string;
  userName?: string;
  wallet: UserWallet;
  transactions: WalletTransaction[];
  selectedModelId: AIModelId;
  modelAvailability: Record<string, boolean>;
  onSelectModel: (modelId: AIModelId) => void;
  onRechargePlan: (plan: RechargePlan, paymentNote?: string) => Promise<void>;
  onRequireSignIn: () => void;
  onBackToChat?: () => void;
}

interface RazorpaySuccessPayload {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: { name?: string; email?: string };
  theme?: { color?: string };
  handler: (response: RazorpaySuccessPayload) => void;
  modal?: { ondismiss?: () => void };
}

interface RazorpayWindow {
  Razorpay?: new (options: RazorpayOptions) => {
    open: () => void;
    on: (event: string, cb: (err: { error?: { description?: string } }) => void) => void;
  };
  Paytm?: {
    CheckoutJS?: {
      init: (config: {
        root: string;
        flow: string;
        data: {
          orderId: string;
          token: string;
          tokenType: string;
          amount: string;
        };
        handler: {
          notifyMerchant: (eventName: string, data: unknown) => void;
          transactionStatus: (data: Record<string, unknown>) => void;
        };
      }) => Promise<void>;
      invoke: () => void;
    };
  };
}

function loadExternalScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Unable to load payment SDK: ${src}`));
    document.body.appendChild(script);
  });
}

function formatTime(ms: number): string {
  try {
    return new Date(ms).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Recent';
  }
}

function formatPlanName(planId: UserWallet['activePlanId']): string {
  if (planId === 'free') return 'Free Default';
  const match = RECHARGE_PLANS.find((p) => p.id === planId);
  return match ? match.name : planId;
}

export function PlansWalletView({
  isSignedIn,
  userId,
  userEmail,
  userName,
  wallet,
  transactions,
  selectedModelId,
  modelAvailability,
  onSelectModel,
  onRechargePlan,
  onRequireSignIn,
  onBackToChat,
}: PlansWalletViewProps) {
  const [confirmPlan, setConfirmPlan] = useState<RechargePlan | null>(null);
  const [isRecharging, setIsRecharging] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig>({
    razorpayReady: false,
    paytmReady: false,
    razorpayKeyId: '',
    paytmMid: '',
    paytmWebsite: 'DEFAULT',
  });
  const [gatewayChoice, setGatewayChoice] = useState<PaymentGatewayChoice>('sandbox');

  useEffect(() => {
    let cancelled = false;
    fetch('/api/payments/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: PaymentConfig | null) => {
        if (!cancelled && data) {
          setPaymentConfig(data);
          if (data.razorpayReady) {
            setGatewayChoice('razorpay');
          } else if (data.paytmReady) {
            setGatewayChoice('paytm');
          } else {
            setGatewayChoice('sandbox');
          }
        }
      })
      .catch(() => {
        // Keep preview sandbox fallback if config endpoint is unreachable
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeModel = getAIModelSpec(selectedModelId);
  const hasLiveGateway = paymentConfig.razorpayReady || paymentConfig.paytmReady;

  const openCheckout = (plan: RechargePlan) => {
    if (!isSignedIn || !userId) {
      onRequireSignIn();
      return;
    }
    setCheckoutError(null);
    if (paymentConfig.razorpayReady) {
      setGatewayChoice('razorpay');
    } else if (paymentConfig.paytmReady) {
      setGatewayChoice('paytm');
    } else {
      setGatewayChoice('sandbox');
    }
    setConfirmPlan(plan);
  };

  const getAuthHeaders = async (): Promise<Record<string, string>> => {
    const idToken = getMongoToken();
    return {
      'Content-Type': 'application/json',
      ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
    };
  };

  const handleRazorpayCheckout = async (plan: RechargePlan) => {
    if (!userId) return;
    setIsRecharging(true);
    setCheckoutError(null);

    try {
      const headers = await getAuthHeaders();
      const orderRes = await fetch('/api/payments/razorpay/order', {
        method: 'POST',
        headers,
        body: JSON.stringify({ planId: plan.id }),
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok) {
        throw new Error(orderData.error || 'Could not initialize Razorpay order.');
      }

      await loadExternalScript('https://checkout.razorpay.com/v1/checkout.js');
      const rzpCtor = (window as unknown as RazorpayWindow).Razorpay;
      if (!rzpCtor) {
        throw new Error('Razorpay checkout failed to load.');
      }

      const instance = new rzpCtor({
        key: orderData.keyId,
        amount: orderData.amountPaise,
        currency: orderData.currency || 'INR',
        name: 'Emberchat',
        description: `${plan.name} · ${plan.tokens.toLocaleString()} Tokens`,
        order_id: orderData.orderId,
        prefill: {
          name: userName || undefined,
          email: userEmail || undefined,
        },
        theme: { color: '#8B5CF6' },
        handler: async (paymentResp) => {
          try {
            const verifyHeaders = await getAuthHeaders();
            const verifyRes = await fetch('/api/payments/razorpay/verify', {
              method: 'POST',
              headers: verifyHeaders,
              body: JSON.stringify({
                orderId: paymentResp.razorpay_order_id,
                paymentId: paymentResp.razorpay_payment_id,
                signature: paymentResp.razorpay_signature,
                planId: plan.id,
              }),
            });
            const verifyData = await verifyRes.json();
            if (!verifyRes.ok || !verifyData.verified) {
              throw new Error(verifyData.error || 'Razorpay payment verification failed.');
            }
            await onRechargePlan(
              plan,
              `Razorpay · ${String(paymentResp.razorpay_payment_id).slice(-10)}`
            );
            setNotice(
              `Payment verified (${plan.inrPriceLabel}). Credited ${plan.tokens.toLocaleString()} tokens from ${plan.name}.`
            );
            setConfirmPlan(null);
          } catch (err) {
            setCheckoutError(
              err instanceof Error ? err.message : 'Unable to verify payment.'
            );
          } finally {
            setIsRecharging(false);
          }
        },
        modal: {
          ondismiss: () => {
            setIsRecharging(false);
          },
        },
      });

      instance.on('payment.failed', (failure) => {
        setCheckoutError(
          failure.error?.description || 'Payment was declined or cancelled.'
        );
        setIsRecharging(false);
      });

      instance.open();
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Unable to start Razorpay.');
      setIsRecharging(false);
    }
  };

  const handlePaytmCheckout = async (plan: RechargePlan) => {
    if (!userId) return;
    setIsRecharging(true);
    setCheckoutError(null);

    try {
      const headers = await getAuthHeaders();
      const initRes = await fetch('/api/payments/paytm/initiate', {
        method: 'POST',
        headers,
        body: JSON.stringify({ planId: plan.id }),
      });
      const initData = await initRes.json();
      if (!initRes.ok || !initData.txnToken) {
        throw new Error(initData.error || 'Could not initiate Paytm checkout.');
      }

      const sdkUrl = `https://securegw.paytm.in/merchantpgpui/checkoutjs/merchants/${encodeURIComponent(
        initData.mid
      )}.js`;
      await loadExternalScript(sdkUrl);

      const checkoutJs = (window as unknown as RazorpayWindow).Paytm?.CheckoutJS;
      if (!checkoutJs) {
        throw new Error('Paytm Checkout SDK failed to initialize.');
      }

      await checkoutJs.init({
        root: '',
        flow: 'DEFAULT',
        data: {
          orderId: initData.orderId,
          token: initData.txnToken,
          tokenType: 'TXN_TOKEN',
          amount: initData.amountInr,
        },
        handler: {
          notifyMerchant: (eventName) => {
            if (eventName === 'APP_CLOSED') {
              setIsRecharging(false);
            }
          },
          transactionStatus: async () => {
            try {
              const verifyHeaders = await getAuthHeaders();
              const verifyRes = await fetch('/api/payments/paytm/verify', {
                method: 'POST',
                headers: verifyHeaders,
                body: JSON.stringify({
                  orderId: initData.orderId,
                  planId: plan.id,
                }),
              });
              const verifyData = await verifyRes.json();
              if (!verifyRes.ok || !verifyData.verified) {
                throw new Error(verifyData.error || 'Paytm transaction verification failed.');
              }
              await onRechargePlan(
                plan,
                `Paytm · ${String(verifyData.paymentId || initData.orderId).slice(-10)}`
              );
              setNotice(
                `Paytm payment verified (${plan.inrPriceLabel}). Credited ${plan.tokens.toLocaleString()} tokens from ${plan.name}.`
              );
              setConfirmPlan(null);
            } catch (err) {
              setCheckoutError(
                err instanceof Error ? err.message : 'Unable to verify Paytm payment.'
              );
            } finally {
              setIsRecharging(false);
            }
          },
        },
      });

      checkoutJs.invoke();
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Unable to start Paytm.');
      setIsRecharging(false);
    }
  };

  const handleSandboxRecharge = async (plan: RechargePlan) => {
    setIsRecharging(true);
    setCheckoutError(null);
    try {
      await onRechargePlan(plan, 'Preview Sandbox');
      setNotice(
        `Preview credit added: +${plan.tokens.toLocaleString()} tokens from ${plan.name}.`
      );
      setConfirmPlan(null);
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Recharge failed.');
    } finally {
      setIsRecharging(false);
    }
  };

  const handleConfirmCheckout = async () => {
    if (!confirmPlan) return;
    if (!isSignedIn || !userId) {
      setConfirmPlan(null);
      onRequireSignIn();
      return;
    }

    if (gatewayChoice === 'razorpay' && paymentConfig.razorpayReady) {
      await handleRazorpayCheckout(confirmPlan);
      return;
    }
    if (gatewayChoice === 'paytm' && paymentConfig.paytmReady) {
      await handlePaytmCheckout(confirmPlan);
      return;
    }
    await handleSandboxRecharge(confirmPlan);
  };

  const handleChooseModel = (model: AIModelSpec) => {
    if (model.tokenCost > 0 && !isSignedIn) {
      onRequireSignIn();
      return;
    }
    if (model.tokenCost > 0 && wallet.tokenBalance < model.tokenCost) {
      setNotice(
        `${model.name} uses ${model.tokenCost} tokens per reply. Recharge any token pack below to unlock it — free accounts continue seamlessly on Ember Standard.`
      );
      return;
    }
    const isAvailable = modelAvailability[model.id] ?? !model.envKeyName;
    if (!isAvailable && model.envKeyName) {
      setNotice(
        `${model.name} requires ${model.envKeyName} configured in Settings > Secrets. Select Gemini 4 Pro or Gemini Literary Pro to use tokens right now.`
      );
      return;
    }
    onSelectModel(model.id);
    setNotice(`Active AI engine switched to ${model.name}.`);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-12">
      {/* Studio Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#A78BFA]">
            Wallet &amp; Flagship AI Billing
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
            AI Models &amp; Token Plans
          </h1>
          <p className="text-sm text-[#A5A1B8] leading-relaxed">
            Every account chats free forever on{' '}
            <strong className="text-white font-semibold">Ember Standard</strong>. Recharge token
            packs via UPI, Paytm, Cards, or Bank Transfer to unlock Gemini 4 Pro, Claude 4 Sonnet,
            DeepSeek 4.0, GPT-4o, and Mistral Large.
          </p>
        </div>

        {onBackToChat && (
          <button
            type="button"
            onClick={onBackToChat}
            className="px-4 py-2 rounded-lg bg-[#100E18] hover:bg-[#191526] border border-white/[0.1] text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
          >
            Back to Chat
          </button>
        )}
      </header>

      {notice && (
        <div className="px-4 py-3 rounded-xl bg-[#141024] border border-[#8B5CF6]/45 text-xs text-[#E9E4FF] flex items-center justify-between gap-4">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-white hover:underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 3-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#100E18] border border-white/[0.08] rounded-xl p-5 flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[#9E99B5]">Token Balance</span>
            <div className="font-display text-3xl font-bold text-white tabular-nums tracking-tight">
              {wallet.tokenBalance.toLocaleString()}
            </div>
            <p className="text-xs text-[#8B87A3]">
              Tier: <span className="text-[#C4B5FD] font-medium">{formatPlanName(wallet.activePlanId)}</span>
            </p>
          </div>
          <Coins className="w-5 h-5 text-[#A78BFA] shrink-0 mt-0.5" />
        </div>

        <div className="bg-[#100E18] border border-white/[0.08] rounded-xl p-5 flex items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <span className="text-xs font-medium text-[#9E99B5]">Active AI Engine</span>
            <div className="font-display text-xl font-semibold text-white truncate">
              {activeModel.name}
            </div>
            <p className="text-xs text-[#8B87A3] tabular-nums">
              {activeModel.tokenCost === 0
                ? '0 tokens / reply · Free Default'
                : `${activeModel.tokenCost} tokens / reply · ${activeModel.provider}`}
            </p>
          </div>
          <Cpu className="w-5 h-5 text-[#A78BFA] shrink-0 mt-0.5" />
        </div>

        <div className="bg-[#100E18] border border-white/[0.08] rounded-xl p-5 flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[#9E99B5]">Lifetime Activity</span>
            <div className="font-display text-xl font-semibold text-white tabular-nums">
              {wallet.totalTokensPurchased.toLocaleString()} purchased
            </div>
            <p className="text-xs text-[#8B87A3] tabular-nums">
              {wallet.totalTokensUsed.toLocaleString()} tokens spent on Pro models
            </p>
          </div>
          <Wallet className="w-5 h-5 text-[#A78BFA] shrink-0 mt-0.5" />
        </div>
      </section>

      {/* Merchant Settlement / Payment Gateway Readiness Strip */}
      <section className="bg-[#100E18] border border-white/[0.08] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#A78BFA] shrink-0" />
            <h2 className="font-display text-sm font-semibold text-white">
              Direct Settlement Gateways (UPI · Paytm · Cards · Bank Account)
            </h2>
          </div>
          {hasLiveGateway ? (
            <p className="text-xs text-[#A5A1B8] leading-relaxed">
              Live merchant checkout is active. Verified INR payments settle directly into your
              linked Razorpay or Paytm Business bank account after server signature verification.
            </p>
          ) : (
            <p className="text-xs text-[#A5A1B8] leading-relaxed max-w-3xl">
              To collect real INR payments directly into your bank account or Paytm merchant wallet,
              add <span className="font-mono text-[#D4C8FF]">RAZORPAY_KEY_ID</span> &amp;{' '}
              <span className="font-mono text-[#D4C8FF]">RAZORPAY_KEY_SECRET</span> (for UPI,
              Paytm, Cards &amp; Bank transfer) or{' '}
              <span className="font-mono text-[#D4C8FF]">PAYTM_MID</span> &amp;{' '}
              <span className="font-mono text-[#D4C8FF]">PAYTM_MERCHANT_KEY</span> in{' '}
              <strong className="text-white">Settings &gt; Secrets</strong>. Preview Sandbox mode
              remains available below for testing.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs shrink-0 tabular-nums">
          <div className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${
                paymentConfig.razorpayReady ? 'bg-emerald-400' : 'bg-amber-400/75'
              }`}
            />
            <span className="text-[#D4D2E0]">
              Razorpay UPI / Bank:{' '}
              <strong className="text-white font-medium">
                {paymentConfig.razorpayReady ? 'Live' : 'Keys Needed'}
              </strong>
            </span>
          </div>
          <span className="text-white/20" aria-hidden="true">
            ·
          </span>
          <div className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${
                paymentConfig.paytmReady ? 'bg-emerald-400' : 'bg-amber-400/75'
              }`}
            />
            <span className="text-[#D4D2E0]">
              Paytm Business:{' '}
              <strong className="text-white font-medium">
                {paymentConfig.paytmReady ? 'Live' : 'Keys Needed'}
              </strong>
            </span>
          </div>
        </div>
      </section>

      {/* Token Recharge Plans */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-semibold text-white">
              Recharge Token Packs
            </h2>
            <p className="text-xs text-[#8B87A3]">
              Tokens never expire. If your balance reaches zero, chats automatically fall back to
              Ember Standard with zero interruption.
            </p>
          </div>
          <span className="text-xs text-[#8B87A3] font-mono">
            UPI · Paytm · Cards · Netbanking
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {RECHARGE_PLANS.map((plan) => (
            <div
              key={plan.id}
              className={`rounded-xl p-5 flex flex-col justify-between gap-6 border transition-colors ${
                plan.popular
                  ? 'bg-[#131020] border-[#8B5CF6]/70'
                  : 'bg-[#100E18] border-white/[0.08] hover:border-white/[0.18]'
              }`}
            >
              <div className="space-y-4">
                <div className="space-y-1">
                  {(plan.popular || plan.bonusLabel) && (
                    <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#C4B5FD]">
                      {[plan.popular ? 'Most Popular' : null, plan.bonusLabel]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                  )}
                  <h3 className="font-display text-lg font-semibold text-white">{plan.name}</h3>
                </div>

                <div className="space-y-1">
                  <div className="flex items-baseline gap-2.5 tabular-nums">
                    <span className="font-display text-3xl font-bold text-white tracking-tight">
                      {plan.inrPriceLabel}
                    </span>
                    <span className="text-xs text-[#8B87A3] font-mono">
                      ({plan.priceLabel} USD)
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-[#C4B5FD] tabular-nums">
                    <Coins className="w-4 h-4 shrink-0" />
                    <span>{plan.tokens.toLocaleString()} Tokens</span>
                  </div>
                </div>

                <p className="text-xs text-[#A5A1B8] leading-relaxed">{plan.description}</p>
              </div>

              <button
                type="button"
                onClick={() => openCheckout(plan)}
                className={`w-full py-2.5 px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  plan.popular
                    ? 'bg-[#8B5CF6] hover:bg-[#9D74F7] text-white'
                    : 'bg-[#191526] hover:bg-[#231E35] border border-white/[0.1] text-white'
                }`}
              >
                Buy {plan.inrPriceLabel}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* AI Models Matrix */}
      <section className="space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-semibold text-white">
            Available AI Engines
          </h2>
          <p className="text-xs text-[#8B87A3]">
            Select your active storytelling model. Free accounts stay on Ember Standard; token
            recharges unlock flagship engines.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {AI_MODELS.map((model) => {
            const isDefault = model.id === DEFAULT_AI_MODEL_ID;
            const isSelected = selectedModelId === model.id;
            const isReadyOnServer = modelAvailability[model.id] ?? !model.envKeyName;
            const hasEnoughTokens = wallet.tokenBalance >= model.tokenCost;
            const lockedByTokens = model.tokenCost > 0 && !hasEnoughTokens;

            return (
              <div
                key={model.id}
                className={`rounded-xl p-5 flex flex-col justify-between gap-5 border transition-colors ${
                  isSelected
                    ? 'bg-[#141022] border-[#8B5CF6]'
                    : 'bg-[#100E18] border-white/[0.08] hover:border-white/[0.16]'
                }`}
              >
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-display text-base font-semibold text-white truncate">
                          {model.name}
                        </h3>
                        {isDefault && (
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#8B87A3] mt-0.5">
                        {model.provider} · {model.speedLabel}
                      </p>
                    </div>

                    <div className="shrink-0 text-right tabular-nums">
                      {model.tokenCost === 0 ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                          <Zap className="w-3.5 h-3.5" />
                          Free
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#D4C8FF]">
                          <Coins className="w-3.5 h-3.5 text-[#A78BFA]" />
                          {model.tokenCost} tok/msg
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-[#B4B0C8] leading-relaxed">{model.description}</p>

                  <p className="text-[11px] text-[#8B87A3]">
                    {model.highlights.join(' · ')}
                  </p>
                </div>

                <div className="pt-3 border-t border-white/[0.07] flex items-center justify-between gap-2">
                  <span
                    className={`text-[11px] font-medium ${
                      isReadyOnServer ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {isReadyOnServer ? 'Ready on server' : `Requires ${model.envKeyName}`}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleChooseModel(model)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-[#8B5CF6] text-white'
                        : lockedByTokens
                          ? 'bg-[#171422] border border-white/[0.1] text-[#9E99B5] hover:text-white'
                          : 'bg-[#191526] hover:bg-[#241F38] border border-white/[0.1] text-white'
                    }`}
                  >
                    {isSelected ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Active</span>
                      </>
                    ) : lockedByTokens ? (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        <span>Need Tokens</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Use Model</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Token & Payment Ledger */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold text-white">
          Payment &amp; Token Ledger
        </h2>
        <div className="bg-[#100E18] border border-white/[0.08] rounded-xl overflow-hidden">
          {!isSignedIn ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-xs text-[#A5A1B8]">
                Sign in to save your token balance, purchase token packs via UPI or Paytm, and view
                your verified ledger.
              </p>
              <button
                type="button"
                onClick={onRequireSignIn}
                className="px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#9D74F7] text-xs font-medium text-white"
              >
                Sign In
              </button>
            </div>
          ) : transactions.length === 0 ? (
            <div className="p-8 text-xs text-[#8B87A3] text-center">
              No token recharges or Pro model usage yet. You are currently chatting free on Ember
              Standard.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-[#8B87A3]">
                  <tr>
                    <th className="px-5 py-3 font-medium">Activity</th>
                    <th className="px-5 py-3 font-medium">Date</th>
                    <th className="px-5 py-3 font-medium text-right">Amount</th>
                    <th className="px-5 py-3 font-medium text-right">Tokens</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {transactions.map((tx) => {
                    const isCredit = tx.tokensDelta > 0;
                    return (
                      <tr key={tx.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                isCredit
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : 'bg-[#8B5CF6]/15 text-[#C4B5FD]'
                              }`}
                            >
                              {isCredit ? (
                                <ArrowDownLeft className="w-3.5 h-3.5" />
                              ) : (
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              )}
                            </span>
                            <span className="font-medium text-white truncate max-w-md">
                              {tx.description}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-[#8B87A3] whitespace-nowrap">
                          {formatTime(tx.createdAtMs)}
                        </td>
                        <td className="px-5 py-3.5 text-right text-[#A5A1B8] font-mono tabular-nums whitespace-nowrap">
                          {tx.amountCents > 0 ? `$${(tx.amountCents / 100).toFixed(2)}` : '—'}
                        </td>
                        <td
                          className={`px-5 py-3.5 text-right font-semibold font-mono tabular-nums whitespace-nowrap ${
                            isCredit ? 'text-emerald-300' : 'text-[#D4D2E0]'
                          }`}
                        >
                          {isCredit
                            ? `+${tx.tokensDelta.toLocaleString()}`
                            : tx.tokensDelta.toLocaleString()}{' '}
                          tok
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Checkout Modal */}
      {confirmPlan && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !isRecharging && setConfirmPlan(null)}
        >
          <div
            className="max-w-md w-full bg-[#100E18] border border-white/[0.12] rounded-2xl p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5">
              <div className="flex items-center gap-2.5">
                <Crown className="w-5 h-5 text-[#C4B5FD]" />
                <h3 className="font-display text-lg font-semibold text-white">
                  Token Pack Checkout
                </h3>
              </div>
              <button
                type="button"
                disabled={isRecharging}
                onClick={() => setConfirmPlan(null)}
                aria-label="Close checkout modal"
                className="p-1.5 rounded-lg text-[#9E99B5] hover:text-white hover:bg-white/[0.05]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Order Breakdown */}
            <div className="space-y-2.5 border-b border-white/[0.08] pb-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#9E99B5]">Selected Pack</span>
                <span className="font-semibold text-white">{confirmPlan.name}</span>
              </div>
              <div className="flex items-center justify-between tabular-nums">
                <span className="text-[#9E99B5]">Tokens Credited</span>
                <span className="font-semibold text-emerald-300">
                  +{confirmPlan.tokens.toLocaleString()} tokens
                </span>
              </div>
              <div className="flex items-center justify-between tabular-nums">
                <span className="text-[#9E99B5]">Balance After Top-up</span>
                <span className="font-semibold text-white">
                  {(wallet.tokenBalance + confirmPlan.tokens).toLocaleString()} tokens
                </span>
              </div>
              <div className="pt-2 flex items-baseline justify-between tabular-nums">
                <span className="text-[#9E99B5]">Total Payable</span>
                <div className="text-right">
                  <span className="text-lg font-bold text-white">{confirmPlan.inrPriceLabel}</span>
                  <span className="text-[11px] text-[#8B87A3] ml-1.5 font-mono">
                    ({confirmPlan.priceLabel})
                  </span>
                </div>
              </div>
            </div>

            {/* Payment Method Selector */}
            <div className="space-y-2">
              <span className="text-xs font-medium text-[#D4D2E0] block">
                Select Payment Method
              </span>

              <div className="space-y-2">
                <button
                  type="button"
                  disabled={!paymentConfig.razorpayReady || isRecharging}
                  onClick={() => setGatewayChoice('razorpay')}
                  className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors ${
                    gatewayChoice === 'razorpay'
                      ? 'bg-[#17132A] border-[#8B5CF6]'
                      : paymentConfig.razorpayReady
                        ? 'bg-[#0C0A13] border-white/[0.09] hover:border-white/20'
                        : 'bg-[#0C0A13]/60 border-white/[0.06] opacity-55 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Building2 className="w-4 h-4 text-[#C4B5FD] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white">
                        Razorpay · UPI, Paytm, Cards &amp; Bank
                      </div>
                      <div className="text-[11px] text-[#8B87A3] truncate">
                        {paymentConfig.razorpayReady
                          ? 'Direct bank payout via Razorpay India'
                          : 'Set RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET'}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-medium text-[#C4B5FD] shrink-0">
                    {paymentConfig.razorpayReady ? 'Live' : 'Setup'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!paymentConfig.paytmReady || isRecharging}
                  onClick={() => setGatewayChoice('paytm')}
                  className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors ${
                    gatewayChoice === 'paytm'
                      ? 'bg-[#17132A] border-[#8B5CF6]'
                      : paymentConfig.paytmReady
                        ? 'bg-[#0C0A13] border-white/[0.09] hover:border-white/20'
                        : 'bg-[#0C0A13]/60 border-white/[0.06] opacity-55 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Smartphone className="w-4 h-4 text-[#C4B5FD] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white">
                        Paytm Business Gateway
                      </div>
                      <div className="text-[11px] text-[#8B87A3] truncate">
                        {paymentConfig.paytmReady
                          ? 'Paytm Wallet, UPI & Bank settlement'
                          : 'Set PAYTM_MID & PAYTM_MERCHANT_KEY'}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-medium text-[#C4B5FD] shrink-0">
                    {paymentConfig.paytmReady ? 'Live' : 'Setup'}
                  </span>
                </button>

                {!hasLiveGateway && (
                  <button
                    type="button"
                    disabled={isRecharging}
                    onClick={() => setGatewayChoice('sandbox')}
                    className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors ${
                      gatewayChoice === 'sandbox'
                        ? 'bg-[#17132A] border-[#8B5CF6]'
                        : 'bg-[#0C0A13] border-white/[0.09]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <CreditCard className="w-4 h-4 text-emerald-300 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white">
                          Preview Sandbox Recharge
                        </div>
                        <div className="text-[11px] text-[#8B87A3]">
                          Test tokens immediately with zero real money charged
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] font-medium text-emerald-300 shrink-0">
                      Test Mode
                    </span>
                  </button>
                )}
              </div>
            </div>

            {checkoutError && (
              <div className="p-3 rounded-lg bg-red-950/50 border border-red-500/35 text-xs text-red-200">
                {checkoutError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={isRecharging}
                onClick={() => setConfirmPlan(null)}
                className="px-4 py-2 rounded-lg bg-[#171422] hover:bg-[#211D31] border border-white/[0.1] text-xs font-medium text-[#D4D2E0]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isRecharging}
                onClick={handleConfirmCheckout}
                className="px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#9D74F7] disabled:opacity-50 text-xs font-semibold text-white inline-flex items-center gap-1.5"
              >
                <Coins className="w-3.5 h-3.5" />
                <span>
                  {isRecharging
                    ? 'Processing...'
                    : gatewayChoice === 'razorpay'
                      ? `Pay ${confirmPlan.inrPriceLabel} via Razorpay`
                      : gatewayChoice === 'paytm'
                        ? `Pay ${confirmPlan.inrPriceLabel} via Paytm`
                        : `Complete Preview Recharge (+${confirmPlan.tokens.toLocaleString()})`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
