import { A as e, B as t, C as n, D as r, E as i, F as a, G as o, H as s, I as c, J as l, K as u, L as d, M as f, N as p, O as m, P as h, R as g, S as _, T as v, U as y, V as b, W as x, _ as S, a as C, b as w, c as T, d as E, f as D, g as O, h as k, i as A, j, k as M, l as N, m as P, n as F, o as I, p as L, q as R, r as z, s as B, u as V, v as H, w as U, x as W, y as G, z as K } from "./index-DApnAzQX.js";
var q = class q extends l {
	constructor() {
		super(), this.lastConfirmationResult = /* @__PURE__ */ new Map();
		let e = G();
		e.onAuthStateChanged((e) => this.handleAuthStateChange(e)), e.onIdTokenChanged((e) => void this.handleIdTokenChange(e));
	}
	async applyActionCode(e) {
		let t = G();
		return V(t, e.oobCode);
	}
	async createUserWithEmailAndPassword(e) {
		let t = G(), n = await k(t, e.email, e.password);
		return this.createSignInResult(n, null);
	}
	async confirmPasswordReset(e) {
		let t = G();
		return L(t, e.oobCode, e.newPassword);
	}
	async confirmVerificationCode(e) {
		let { verificationCode: t, verificationId: n } = e, r = this.lastConfirmationResult.get(n);
		if (!r) throw Error(q.ERROR_CONFIRMATION_RESULT_MISSING);
		let i = await r.confirm(t);
		return this.createSignInResult(i, null);
	}
	async deleteUser() {
		let e = G().currentUser;
		if (!e) throw Error(q.ERROR_NO_USER_SIGNED_IN);
		return O(e);
	}
	async fetchSignInMethodsForEmail(e) {
		let t = G();
		return { signInMethods: await S(t, e.email) };
	}
	async getPendingAuthResult() {
		throw this.unimplemented(`Not implemented on web.`);
	}
	async getCurrentUser() {
		let e = G();
		return { user: this.createUserResult(e.currentUser) };
	}
	async getIdToken(e) {
		let t = G();
		if (!t.currentUser) throw Error(q.ERROR_NO_USER_SIGNED_IN);
		return { token: await t.currentUser.getIdToken(e?.forceRefresh) || `` };
	}
	async getIdTokenResult(e) {
		let t = G();
		if (!t.currentUser) throw Error(q.ERROR_NO_USER_SIGNED_IN);
		let n = await t.currentUser.getIdTokenResult(e?.forceRefresh);
		return Object.assign(Object.assign({}, n), {
			authTime: Date.parse(n.authTime),
			expirationTime: Date.parse(n.expirationTime),
			issuedAtTime: Date.parse(n.issuedAtTime)
		});
	}
	async getRedirectResult() {
		let e = G(), t = await w(e), n = t ? B.credentialFromResult(t) : null;
		return this.createSignInResult(t, n);
	}
	async getTenantId() {
		return { tenantId: G().tenantId };
	}
	async isSignInWithEmailLink(e) {
		let t = G();
		return { isSignInWithEmailLink: n(t, e.emailLink) };
	}
	async linkWithApple(e) {
		let t = new B(R.APPLE);
		this.applySignInOptions(e || {}, t);
		let n = await this.linkCurrentUserWithPopupOrRedirect(t, e?.mode), r = B.credentialFromResult(n);
		return this.createSignInResult(n, r);
	}
	async linkWithEmailAndPassword(e) {
		let t = F.credential(e.email, e.password), n = await this.linkCurrentUserWithCredential(t);
		return this.createSignInResult(n, t);
	}
	async linkWithEmailLink(e) {
		let t = F.credentialWithLink(e.email, e.emailLink), n = await this.linkCurrentUserWithCredential(t);
		return this.createSignInResult(n, t);
	}
	async linkWithFacebook(e) {
		let t = new z();
		this.applySignInOptions(e || {}, t);
		let n = await this.linkCurrentUserWithPopupOrRedirect(t, e?.mode), r = z.credentialFromResult(n);
		return this.createSignInResult(n, r);
	}
	async linkWithGameCenter() {
		throw this.unimplemented(`Not implemented on web.`);
	}
	async linkWithGithub(e) {
		let t = new A();
		this.applySignInOptions(e || {}, t);
		let n = await this.linkCurrentUserWithPopupOrRedirect(t, e?.mode), r = A.credentialFromResult(n);
		return this.createSignInResult(n, r);
	}
	async linkWithGoogle(e) {
		let t = new C();
		this.applySignInOptions(e || {}, t);
		let n = await this.linkCurrentUserWithPopupOrRedirect(t, e?.mode), r = C.credentialFromResult(n);
		return this.createSignInResult(n, r);
	}
	async linkWithMicrosoft(e) {
		let t = new B(R.MICROSOFT);
		this.applySignInOptions(e || {}, t);
		let n = await this.linkCurrentUserWithPopupOrRedirect(t, e?.mode), r = B.credentialFromResult(n);
		return this.createSignInResult(n, r);
	}
	async linkWithOpenIdConnect(e) {
		let t = new B(e.providerId);
		this.applySignInOptions(e, t);
		let n = await this.linkCurrentUserWithPopupOrRedirect(t, e.mode), r = B.credentialFromResult(n);
		return this.createSignInResult(n, r);
	}
	async linkWithPhoneNumber(e) {
		let t = G().currentUser;
		if (!t) throw Error(q.ERROR_NO_USER_SIGNED_IN);
		if (!e.phoneNumber) throw Error(q.ERROR_PHONE_NUMBER_MISSING);
		if (!e.recaptchaVerifier || !(e.recaptchaVerifier instanceof T)) throw Error(q.ERROR_RECAPTCHA_VERIFIER_MISSING);
		try {
			let n = await v(t, e.phoneNumber, e.recaptchaVerifier), { verificationId: r } = n;
			this.lastConfirmationResult.set(r, n);
			let i = { verificationId: r };
			this.notifyListeners(q.PHONE_CODE_SENT_EVENT, i);
		} catch (e) {
			let t = {
				message: this.getErrorMessage(e),
				code: this.getErrorCode(e)
			};
			this.notifyListeners(q.PHONE_VERIFICATION_FAILED_EVENT, t);
		}
	}
	async linkWithPlayGames() {
		throw this.unimplemented(`Not implemented on web.`);
	}
	async linkWithTwitter(e) {
		let t = new N();
		this.applySignInOptions(e || {}, t);
		let n = await this.linkCurrentUserWithPopupOrRedirect(t, e?.mode), r = N.credentialFromResult(n);
		return this.createSignInResult(n, r);
	}
	async linkWithYahoo(e) {
		let t = new B(R.YAHOO);
		this.applySignInOptions(e || {}, t);
		let n = await this.linkCurrentUserWithPopupOrRedirect(t, e?.mode), r = B.credentialFromResult(n);
		return this.createSignInResult(n, r);
	}
	async reload() {
		let e = G().currentUser;
		if (!e) throw Error(q.ERROR_NO_USER_SIGNED_IN);
		return m(e);
	}
	async revokeAccessToken(e) {
		let t = G();
		return M(t, e.token);
	}
	async sendEmailVerification(t) {
		let n = G().currentUser;
		if (!n) throw Error(q.ERROR_NO_USER_SIGNED_IN);
		return e(n, t?.actionCodeSettings);
	}
	async sendPasswordResetEmail(e) {
		let t = G();
		return j(t, e.email, e.actionCodeSettings);
	}
	async sendSignInLinkToEmail(e) {
		let t = G();
		return f(t, e.email, e.actionCodeSettings);
	}
	async setLanguageCode(e) {
		let t = G();
		t.languageCode = e.languageCode;
	}
	async setPersistence(e) {
		let t = G();
		switch (e.persistence) {
			case u.BrowserLocal:
				await p(t, E);
				break;
			case u.BrowserSession:
				await p(t, D);
				break;
			case u.IndexedDbLocal:
				await p(t, _);
				break;
			case u.InMemory: await p(t, W);
		}
	}
	async setTenantId(e) {
		let t = G();
		t.tenantId = e.tenantId;
	}
	async signInAnonymously() {
		let e = G(), t = await h(e);
		return this.createSignInResult(t, null);
	}
	async signInWithApple(e) {
		let t = new B(R.APPLE);
		this.applySignInOptions(e || {}, t);
		let n = await this.signInWithPopupOrRedirect(t, e?.mode), r = B.credentialFromResult(n);
		return this.createSignInResult(n, r);
	}
	async signInWithCustomToken(e) {
		let t = G(), n = await a(t, e.token);
		return this.createSignInResult(n, null);
	}
	async signInWithEmailAndPassword(e) {
		let t = G(), n = await c(t, e.email, e.password);
		return this.createSignInResult(n, null);
	}
	async signInWithEmailLink(e) {
		let t = G(), n = await d(t, e.email, e.emailLink);
		return this.createSignInResult(n, null);
	}
	async signInWithFacebook(e) {
		let t = new z();
		this.applySignInOptions(e || {}, t);
		let n = await this.signInWithPopupOrRedirect(t, e?.mode), r = z.credentialFromResult(n);
		return this.createSignInResult(n, r);
	}
	async signInWithGithub(e) {
		let t = new A();
		this.applySignInOptions(e || {}, t);
		let n = await this.signInWithPopupOrRedirect(t, e?.mode), r = A.credentialFromResult(n);
		return this.createSignInResult(n, r);
	}
	async signInWithGoogle(e) {
		let t = new C();
		this.applySignInOptions(e || {}, t);
		let n = await this.signInWithPopupOrRedirect(t, e?.mode), r = C.credentialFromResult(n);
		return this.createSignInResult(n, r);
	}
	async signInWithMicrosoft(e) {
		let t = new B(R.MICROSOFT);
		this.applySignInOptions(e || {}, t);
		let n = await this.signInWithPopupOrRedirect(t, e?.mode), r = B.credentialFromResult(n);
		return this.createSignInResult(n, r);
	}
	async signInWithOpenIdConnect(e) {
		let t = new B(e.providerId);
		this.applySignInOptions(e, t);
		let n = await this.signInWithPopupOrRedirect(t, e.mode), r = B.credentialFromResult(n);
		return this.createSignInResult(n, r);
	}
	async signInWithPhoneNumber(e) {
		if (!e.phoneNumber) throw Error(q.ERROR_PHONE_NUMBER_MISSING);
		if (!e.recaptchaVerifier || !(e.recaptchaVerifier instanceof T)) throw Error(q.ERROR_RECAPTCHA_VERIFIER_MISSING);
		let t = G();
		try {
			let n = await g(t, e.phoneNumber, e.recaptchaVerifier), { verificationId: r } = n;
			this.lastConfirmationResult.set(r, n);
			let i = { verificationId: r };
			this.notifyListeners(q.PHONE_CODE_SENT_EVENT, i);
		} catch (e) {
			let t = {
				message: this.getErrorMessage(e),
				code: this.getErrorCode(e)
			};
			this.notifyListeners(q.PHONE_VERIFICATION_FAILED_EVENT, t);
		}
	}
	async signInWithPlayGames() {
		throw this.unimplemented(`Not implemented on web.`);
	}
	async signInWithGameCenter() {
		throw this.unimplemented(`Not implemented on web.`);
	}
	async signInWithTwitter(e) {
		let t = new N();
		this.applySignInOptions(e || {}, t);
		let n = await this.signInWithPopupOrRedirect(t, e?.mode), r = N.credentialFromResult(n);
		return this.createSignInResult(n, r);
	}
	async signInWithYahoo(e) {
		let t = new B(R.YAHOO);
		this.applySignInOptions(e || {}, t);
		let n = await this.signInWithPopupOrRedirect(t, e?.mode), r = B.credentialFromResult(n);
		return this.createSignInResult(n, r);
	}
	async signOut() {
		await G().signOut();
	}
	async unlink(e) {
		let t = G();
		if (!t.currentUser) throw Error(q.ERROR_NO_USER_SIGNED_IN);
		let n = await b(t.currentUser, e.providerId);
		return { user: this.createUserResult(n) };
	}
	async updateEmail(e) {
		let t = G().currentUser;
		if (!t) throw Error(q.ERROR_NO_USER_SIGNED_IN);
		return s(t, e.newEmail);
	}
	async updatePassword(e) {
		let t = G().currentUser;
		if (!t) throw Error(q.ERROR_NO_USER_SIGNED_IN);
		return y(t, e.newPassword);
	}
	async updateProfile(e) {
		let t = G().currentUser;
		if (!t) throw Error(q.ERROR_NO_USER_SIGNED_IN);
		return x(t, {
			displayName: e.displayName,
			photoURL: e.photoUrl
		});
	}
	async useAppLanguage() {
		G().useDeviceLanguage();
	}
	async useEmulator(e) {
		let t = G(), n = e.port || 9099, r = e.scheme || `http`, i = e.disableWarnings === void 0 ? void 0 : { disableWarnings: e.disableWarnings };
		e.host.includes(`://`) ? P(t, `${e.host}:${n}`, i) : P(t, `${r}://${e.host}:${n}`, i);
	}
	async verifyBeforeUpdateEmail(e) {
		let t = G().currentUser;
		if (!t) throw Error(q.ERROR_NO_USER_SIGNED_IN);
		return o(t, e?.newEmail, e?.actionCodeSettings);
	}
	handleAuthStateChange(e) {
		let t = { user: this.createUserResult(e) };
		this.notifyListeners(q.AUTH_STATE_CHANGE_EVENT, t, !0);
	}
	async handleIdTokenChange(e) {
		if (!e) return;
		let t = { token: await e.getIdToken(!1) };
		this.notifyListeners(q.ID_TOKEN_CHANGE_EVENT, t, !0);
	}
	applySignInOptions(e, t) {
		if (e.customParameters) {
			let n = {};
			e.customParameters.map((e) => {
				n[e.key] = e.value;
			}), t.setCustomParameters(n);
		}
		if (e.scopes) for (let n of e.scopes) t.addScope(n);
	}
	signInWithPopupOrRedirect(e, n) {
		let r = G();
		return n === `redirect` ? t(r, e) : K(r, e);
	}
	linkCurrentUserWithPopupOrRedirect(e, t) {
		let n = G();
		if (!n.currentUser) throw Error(q.ERROR_NO_USER_SIGNED_IN);
		return t === `redirect` ? r(n.currentUser, e) : i(n.currentUser, e);
	}
	linkCurrentUserWithCredential(e) {
		let t = G();
		if (!t.currentUser) throw Error(q.ERROR_NO_USER_SIGNED_IN);
		return U(t.currentUser, e);
	}
	requestAppTrackingTransparencyPermission() {
		throw this.unimplemented(`Not implemented on web.`);
	}
	checkAppTrackingTransparencyPermission() {
		throw this.unimplemented(`Not implemented on web.`);
	}
	createSignInResult(e, t) {
		return {
			user: this.createUserResult(e?.user || null),
			credential: this.createCredentialResult(t),
			additionalUserInfo: this.createAdditionalUserInfoResult(e)
		};
	}
	createCredentialResult(e) {
		if (!e) return null;
		let t = { providerId: e.providerId };
		return e instanceof I && (t.accessToken = e.accessToken, t.idToken = e.idToken, t.secret = e.secret), t;
	}
	createUserResult(e) {
		return e ? {
			displayName: e.displayName,
			email: e.email,
			emailVerified: e.emailVerified,
			isAnonymous: e.isAnonymous,
			metadata: this.createUserMetadataResult(e.metadata),
			phoneNumber: e.phoneNumber,
			photoUrl: e.photoURL,
			providerData: this.createUserProviderDataResult(e.providerData),
			providerId: e.providerId,
			tenantId: e.tenantId,
			uid: e.uid
		} : null;
	}
	createUserMetadataResult(e) {
		let t = {};
		return e.creationTime && (t.creationTime = Date.parse(e.creationTime)), e.lastSignInTime && (t.lastSignInTime = Date.parse(e.lastSignInTime)), t;
	}
	createUserProviderDataResult(e) {
		return e.map((e) => ({
			displayName: e.displayName,
			email: e.email,
			phoneNumber: e.phoneNumber,
			photoUrl: e.photoURL,
			providerId: e.providerId,
			uid: e.uid
		}));
	}
	createAdditionalUserInfoResult(e) {
		if (!e) return null;
		let t = H(e);
		if (!t) return null;
		let { isNewUser: n, profile: r, providerId: i, username: a } = t, o = { isNewUser: n };
		return i !== null && (o.providerId = i), r !== null && (o.profile = r), a != null && (o.username = a), o;
	}
	getErrorCode(e) {
		if (e instanceof Object && `code` in e && typeof e.code == `string`) return e.code;
	}
	getErrorMessage(e) {
		return e instanceof Object && `message` in e && typeof e.message == `string` ? e.message : JSON.stringify(e);
	}
};
q.AUTH_STATE_CHANGE_EVENT = `authStateChange`, q.ID_TOKEN_CHANGE_EVENT = `idTokenChange`, q.PHONE_CODE_SENT_EVENT = `phoneCodeSent`, q.PHONE_VERIFICATION_FAILED_EVENT = `phoneVerificationFailed`, q.ERROR_NO_USER_SIGNED_IN = `No user is signed in.`, q.ERROR_PHONE_NUMBER_MISSING = `phoneNumber must be provided.`, q.ERROR_RECAPTCHA_VERIFIER_MISSING = `recaptchaVerifier must be provided and must be an instance of RecaptchaVerifier.`, q.ERROR_CONFIRMATION_RESULT_MISSING = `No confirmation result with this verification id was found.`;
export { q as FirebaseAuthenticationWeb };
