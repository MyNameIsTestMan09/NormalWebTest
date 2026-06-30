(() => {
  "use strict";

  // ─── 状態（生値とスムージング後の値）───
  let rawBeta = 0, rawGamma = 0;   // センサー生値（度）
  let beta = 0, gamma = 0;         // ローパス後（度）
  let hasSensor = false;

  const $ = id => document.getElementById(id);
  const els = {
    body: document.body, gate: $("gate"), start: $("start"), hint: $("hint"),
    hud: $("hud"), bg: $("bg"), nrm: $("nrm"), rgb: $("rgb"), hex: $("hex"),
    sw: $("sw"), gdot: $("gdot"), gline: $("gline"),
  };

  const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
  const lerp  = (a, b, t) => a + (b - a) * t;
  const hex2  = n => n.toString(16).padStart(2, "0").toUpperCase();

  // ─── 傾き → 法線ベクトル ───
  // γ(左右,-90..90)→x, β(前後)→y, z は単位ベクトルになるよう復元。
  // 平置き(β=0,γ=0)で (0,0,1)＝手前向き。
  function tiltToNormal(betaDeg, gammaDeg) {
    const b = clamp(betaDeg, -90, 90) * Math.PI / 180;
    const g = clamp(gammaDeg, -90, 90) * Math.PI / 180;
    let x = Math.sin(g);
    let y = -Math.sin(b);                 // 手前に倒すと法線が下を向く向き
    const r2 = x * x + y * y;
    if (r2 > 1) { const s = 1 / Math.sqrt(r2); x *= s; y *= s; } // 円外に出ないよう正規化
    const z = Math.sqrt(Math.max(0, 1 - (x * x + y * y)));
    return { x, y, z };
  }

  // ─── 法線(-1..1) → ノーマルマップRGB(0..255) ───
  // 標準エンコード： c = (n + 1) / 2
  const encode = n => Math.round(((clamp(n, -1, 1) + 1) * 0.5) * 255);

  // ─── 描画ループ ───
  function frame() {
    // 生値をなめらかに追従（センサーのジッタ低減）
    beta  = lerp(beta,  rawBeta,  0.18);
    gamma = lerp(gamma, rawGamma, 0.18);

    const n = tiltToNormal(beta, gamma);
    const R = encode(n.x), G = encode(n.y), B = encode(n.z);
    const hex = "#" + hex2(R) + hex2(G) + hex2(B);

    els.body.style.backgroundColor = hex;
    els.bg.textContent  = beta.toFixed(1) + "° / " + gamma.toFixed(1) + "°";
    els.nrm.textContent = n.x.toFixed(3) + ", " + n.y.toFixed(3) + ", " + n.z.toFixed(3);
    els.rgb.textContent = R + ", " + G + ", " + B;
    els.hex.textContent = hex;
    els.sw.style.backgroundColor = hex;

    // ギズモ：法線の(x,y)を単位円上にプロット（SVGはy下向きなので符号反転）
    const gx = n.x * 44, gy = -n.y * 44;
    els.gdot.setAttribute("cx", gx.toFixed(1));
    els.gdot.setAttribute("cy", gy.toFixed(1));
    els.gline.setAttribute("x2", gx.toFixed(1));
    els.gline.setAttribute("y2", gy.toFixed(1));

    requestAnimationFrame(frame);
  }

  // ─── センサー入力 ───
  function onOrient(e) {
    if (e.beta === null && e.gamma === null) return;
    hasSensor = true;
    rawBeta  = e.beta  ?? 0;
    rawGamma = e.gamma ?? 0;
  }

  // ─── PC等センサー無し環境用フォールバック（ポインタ移動を傾きに見立てる）───
  function onPointer(e) {
    if (hasSensor) return;
    const nx = (e.clientX / innerWidth)  * 2 - 1;   // -1..1
    const ny = (e.clientY / innerHeight) * 2 - 1;
    rawGamma =  nx * 70;   // 左右
    rawBeta  =  ny * 70;   // 前後
  }

  // ─── 起動（iOSは許可取得が必須）───
  async function activate() {
    try {
      const D = window.DeviceOrientationEvent;
      if (D && typeof D.requestPermission === "function") {
        const res = await D.requestPermission();
        if (res !== "granted") {
          els.hint.textContent = "センサーが許可されませんでした（ポインタ操作で確認できます）";
        }
      }
    } catch (_) {
      els.hint.textContent = "センサーを利用できません（ポインタ操作で確認できます）";
    }
    window.addEventListener("deviceorientation", onOrient, true);
    window.addEventListener("pointermove", onPointer, { passive: true });

    els.gate.style.display = "none";
    els.hud.classList.add("on");
    requestAnimationFrame(frame);
  }

  els.start.addEventListener("click", activate);
})();
