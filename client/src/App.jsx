import React, { useState } from 'react';
import { 
  CreditCard, 
  Loader2, 
  CheckCircle2, 
  AlertCircle, 
  ArrowRight, 
  RefreshCw,
  Info
} from 'lucide-react';

function App() {
  const [amount, setAmount] = useState('100');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [paymentDetails, setPaymentDetails] = useState(null);
  const [shake, setShake] = useState(false);

  const handlePay = async (e) => {
    e.preventDefault();
    setError(null);

    // Validate amount
    const parsedAmount = parseFloat(amount);
    if (!amount || isNaN(parsedAmount) || parsedAmount <= 0) {
      setShake(true);
      setError('Please enter a valid amount greater than 0.');
      setTimeout(() => setShake(false), 400);
      return;
    }

    setLoading(true);

    try {
      // 1. Create order on Express backend
      const response = await fetch('http://localhost:5000/api/payment/order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ amount: parsedAmount }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to initialize payment order');
      }

      // 2. Check if Razorpay script loaded
      if (!window.Razorpay) {
        throw new Error('Razorpay SDK failed to load. Please check your internet connection and reload the page.');
      }

      // 3. Open Razorpay checkout options
      const options = {
        key: data.keyId,
        amount: data.amount,
        currency: data.currency,
        name: 'AuraPay Gateway',
        description: `Order Receipt ID: ${data.orderId.substring(6)}`,
        order_id: data.orderId,
        handler: async function (checkoutResponse) {
          try {
            setLoading(true);
            
            // 4. Verify payment signature on backend
            const verifyResponse = await fetch('http://localhost:5000/api/payment/verify', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                razorpay_order_id: checkoutResponse.razorpay_order_id,
                razorpay_payment_id: checkoutResponse.razorpay_payment_id,
                razorpay_signature: checkoutResponse.razorpay_signature,
              }),
            });

            const verifyData = await verifyResponse.json();

            if (verifyResponse.ok && verifyData.success) {
              setSuccess(true);
              setPaymentDetails({
                amount: parsedAmount,
                orderId: checkoutResponse.razorpay_order_id,
                paymentId: checkoutResponse.razorpay_payment_id,
                signature: checkoutResponse.razorpay_signature
              });

              // Trigger confetti celebration!
              import('canvas-confetti').then((confettiModule) => {
                const confetti = confettiModule.default;
                confetti({
                  particleCount: 120,
                  spread: 80,
                  origin: { y: 0.6 },
                  colors: ['#6366f1', '#a855f7', '#10b981', '#3b82f6']
                });
              });
            } else {
              throw new Error(verifyData.message || 'Signature verification failed.');
            }
          } catch (verifyError) {
            setError(verifyError.message || 'Error verifying signature with the payment gateway.');
          } finally {
            setLoading(false);
          }
        },
        prefill: {
          name: 'Aura Customer',
          email: 'customer@aurapay.com',
          contact: '9999999999',
        },
        theme: {
          color: '#6366f1',
        },
        modal: {
          ondismiss: function () {
            setLoading(false);
          },
        },
      };

      const rzpInstance = new window.Razorpay(options);
      rzpInstance.open();

    } catch (err) {
      setError(err.message || 'An unexpected error occurred while processing the payment.');
      setLoading(false);
    }
  };

  const handleReset = () => {
    setSuccess(false);
    setPaymentDetails(null);
    setError(null);
    setAmount('100');
  };

  return (
    <>
      {/* Glow backgrounds */}
      <div className="glow-blob glow-blob-1"></div>
      <div className="glow-blob glow-blob-2"></div>

      <div className="payment-card">
        {!success ? (
          <div>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1rem' }}>
              <div style={{
                background: 'rgba(99, 102, 241, 0.1)',
                padding: '0.75rem',
                borderRadius: '16px',
                color: '#6366f1',
                border: '1px solid rgba(99, 102, 241, 0.2)'
              }}>
                <CreditCard size={28} />
              </div>
            </div>
            
            <h1 className="card-title">AuraPay Gateway</h1>
            <p className="card-subtitle">Enter amount below to initiate a secure transaction</p>

            {error && (
              <div className={`alert ${error.includes('credentials') ? 'alert-info' : 'alert-danger'}`}>
                <AlertCircle size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <strong>{error.includes('credentials') ? 'Setup Needed' : 'Payment Error'}</strong>
                  <p style={{ margin: '4px 0 0 0' }}>{error}</p>
                  {error.includes('credentials') && (
                    <code className="alert-code">
                      # C:\Users\manom\.gemini\antigravity\scratch\razorpay-payment-app\server\.env<br/>
                      RAZORPAY_KEY_ID=rzp_test_YOUR_ID<br/>
                      RAZORPAY_KEY_SECRET=YOUR_SECRET_KEY
                    </code>
                  )}
                </div>
              </div>
            )}

            <form onSubmit={handlePay}>
              <div className="input-group">
                <label htmlFor="amount" className="input-label">Payment Amount</label>
                <div className={`amount-input-wrapper ${shake ? 'shake' : ''}`}>
                  <span className="currency-symbol">₹</span>
                  <input
                    type="number"
                    id="amount"
                    className="amount-input"
                    placeholder="0"
                    min="1"
                    step="any"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    disabled={loading}
                    autoComplete="off"
                    autoFocus
                  />
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem', color: '#9ca3af', fontSize: '0.8rem' }}>
                <Info size={14} style={{ color: '#6366f1' }} />
                <span>Minimum transaction amount is ₹1 INR (Test Mode)</span>
              </div>

              <button
                type="submit"
                className="pay-button"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <Loader2 className="spinner" size={20} />
                    <span>Processing Payment...</span>
                  </>
                ) : (
                  <>
                    <span>Pay Now</span>
                    <ArrowRight size={20} />
                  </>
                )}
              </button>
            </form>
          </div>
        ) : (
          <div className="success-container">
            <div className="success-icon-wrapper">
              <CheckCircle2 size={40} />
            </div>

            <h1 className="card-title">Payment Completed</h1>
            <p className="card-subtitle">Your transaction has been verified successfully</p>

            <div className="receipt-details">
              <div className="receipt-row">
                <span className="receipt-label">Amount Paid</span>
                <span className="receipt-value" style={{ fontSize: '1.1rem', color: '#6366f1' }}>
                  ₹{paymentDetails?.amount?.toFixed(2)}
                </span>
              </div>
              <div className="receipt-row">
                <span className="receipt-label">Payment ID</span>
                <span className="receipt-value">{paymentDetails?.paymentId}</span>
              </div>
              <div className="receipt-row">
                <span className="receipt-label">Order ID</span>
                <span className="receipt-value">{paymentDetails?.orderId}</span>
              </div>
              <div className="receipt-row">
                <span className="receipt-label">Status</span>
                <span className="receipt-value success-text">Verified Secure</span>
              </div>
            </div>

            <button
              onClick={handleReset}
              className="secondary-btn"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
            >
              <RefreshCw size={16} />
              <span>Make Another Payment</span>
            </button>
          </div>
        )}
      </div>
    </>
  );
}

export default App;
