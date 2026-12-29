import Mathlib.MeasureTheory.Integral.IntervalIntegral.TrapezoidalRule
import Mathlib.Analysis.SpecialFunctions.Integrals.Basic
import Mathlib.Analysis.Calculus.IteratedDeriv.Lemmas
import Mathlib.Analysis.Real.Sqrt
import Mathlib.Tactic.FieldSimp
import Mathlib.Tactic.Linarith
import Mathlib.Tactic.NormNum
import Mathlib.Tactic.Positivity
import Mathlib.Tactic.FunProp
import Mathlib.Tactic.Ring

namespace MeshReview
open MeasureTheory

/-- Assumptions in the numerical-analysis exercise. The bound includes endpoints. -/
def Admissible (a b M : ℝ) (f : ℝ → ℝ) : Prop :=
  ContDiffOn ℝ 2 f (Set.uIcc a b) ∧
  ∀ x ∈ Set.uIcc a b, |iteratedDerivWithin 2 f (Set.uIcc a b) x| ≤ M

variable {a b M ε : ℝ} {N : ℕ}

theorem estimate (hab : a < b) (hM : 0 < M) (hN : 0 < N)
    (f : ℝ → ℝ) (hf : Admissible a b M f) :
    |trapezoidal_error f N a b| ≤ (b-a) * M * ((b-a)/N)^2 / 12 := by
  have bound (x : ℝ) : |iteratedDerivWithin 2 f (Set.uIcc a b) x| ≤ M := by
    by_cases hx : x ∈ Set.uIcc a b
    · exact hf.2 x hx
    have outside : x ∉ closure (Set.uIcc a b) := by rwa [isClosed_uIcc.closure_eq]
    rw [show 2 = 1 + (1 : ℕ) by rfl, iteratedDerivWithin_succ,
      derivWithin_zero_of_notMem_closure outside, abs_zero]
    exact hM.le
  have h := trapezoidal_error_le_of_c2 hf.1 bound hN
  rw [abs_of_pos (sub_pos.mpr hab)] at h
  convert h using 1
  simp only [div_pow]
  ring

theorem threshold (hab : a < b) (hM : 0 < M) (hε : 0 < ε) (N : ℕ) :
    (b-a) * M * ((b-a)/N)^2 / 12 ≤ ε ↔ (b-a)/N ≤ Real.sqrt (12*ε/((b-a)*M)) := by
  have hd := sub_pos.mpr hab
  have hc := mul_pos hd hM
  rw [Real.le_sqrt (by positivity) (by positivity), le_div_iff₀ hc, div_le_iff₀ (by norm_num : (0:ℝ)<12)]
  ring_nf

/-- A single step bound suffices for every admissible f, including a fixed f. -/
theorem sufficient (hab : a < b) (hM : 0 < M) (hN : 0 < N) (hε : 0 < ε)
    (hstep : (b-a)/N ≤ Real.sqrt (12*ε/((b-a)*M))) :
    ∀ f, Admissible a b M f → |trapezoidal_error f N a b| ≤ ε := by
  intro f hf
  exact le_trans (estimate hab hM hN f hf) ((threshold hab hM hε N).2 hstep)

/-- The bound is attained on every interval, for every positive panel count. -/
theorem attained (a b M : ℝ) (hN : 0 < N) :
    trapezoidal_error (fun x : ℝ => M/2 * x^2) N a b = (b-a)*M*((b-a)/N)^2 / 12 := by
  let f := fun x : ℝ => M/2 * x^2
  let h := (b-a)/(N:ℝ)
  have hn : 0 < (N:ℝ) := by exact_mod_cast hN
  have he : a + N * h = b := by dsimp [h]; field_simp; ring
  have single (u : ℝ) : trapezoidal_error f 1 u (u+h) = M*h^3 / 12 := by
    unfold trapezoidal_error
    rw [trapezoidal_integral_one]
    dsimp [f]
    rw [intervalIntegral.integral_const_mul, integral_pow]
    norm_num
    ring
  have hc : Continuous f := by unfold f; fun_prop
  have sum := sum_trapezoidal_error_adjacent_intervals (f := f) (a := a) (h := h) hN
    (hc.intervalIntegrable _ _)
  rw [he] at sum
  change trapezoidal_error f N a b = _
  rw [← sum]
  simp_rw [add_mul, one_mul, ← add_assoc, single]
  rw [Finset.sum_const, Finset.card_range, nsmul_eq_mul]
  dsimp [h]
  field_simp

theorem extremizer (hab : a < b) (hM : 0 < M) :
    Admissible a b M (fun x : ℝ => M/2 * x^2) := by
  have hc : ContDiff ℝ 2 (fun x : ℝ => M/2 * x^2) := by fun_prop
  refine ⟨hc.contDiffOn, ?_⟩
  intro x hx
  have d : deriv (fun t : ℝ => M/2 * t^2) = fun t => M * t := by
    funext t
    have step : HasDerivAt (fun t : ℝ => t^2) (2 * t) t := by simpa using (hasDerivAt_pow 2 t)
    rw [(step.const_mul (M/2)).deriv]
    ring
  rw [iteratedDerivWithin_eq_iteratedDeriv (uniqueDiffOn_uIcc hab.ne) hc.contDiffAt hx,
    show 2 = 1 + (1 : ℕ) by rfl, iteratedDeriv_succ, iteratedDeriv_one, d]
  simp [abs_of_pos hM]

/-- The converse fails for a particular f, but holds for a uniform guarantee. -/
theorem uniform_iff (hab : a < b) (hM : 0 < M) (hN : 0 < N) (hε : 0 < ε) :
    (∀ f, Admissible a b M f → |trapezoidal_error f N a b| ≤ ε) ↔
      (b-a)/N ≤ Real.sqrt (12*ε/((b-a)*M)) := by
  rw [← threshold hab hM hε]
  constructor
  · intro all
    have h := all _ (extremizer hab hM)
    rw [attained a b M hN] at h
    exact le_trans (le_abs_self _) h
  · intro bound f hf
    exact le_trans (estimate hab hM hN f hf) bound

theorem fixed_counterexample :
    Admissible 0 1 1 (fun _ => 0) ∧
    |trapezoidal_error (fun _ => 0) 1 0 1| ≤ 1/48 ∧
    ¬ (1 : ℝ) ≤ Real.sqrt (12*(1/48)/((1-0)*1)) := by
  refine ⟨⟨contDiffOn_const, by intro x _; simp⟩, ?_, ?_⟩
  · norm_num [trapezoidal_error]
  · rw [Real.le_sqrt (by norm_num) (by norm_num)]
    norm_num

theorem quadratic_iff (hN : 0 < N) (hε : 0 < ε) :
    trapezoidal_error (fun x : ℝ => x^2) N 0 1 = (1/(N:ℝ))^2 / 6 ∧
    (|trapezoidal_error (fun x : ℝ => x^2) N 0 1| ≤ ε ↔ 1/(N:ℝ) ≤ Real.sqrt (6*ε)) := by
  have eq := attained 0 1 2 hN
  norm_num at eq
  rw [show 2 * ((N:ℝ)^2)⁻¹ / 12 = (1/(N:ℝ))^2 / 6 by ring] at eq
  rw [eq, abs_of_nonneg (by positivity), Real.le_sqrt (by positivity) (by positivity)]
  refine ⟨rfl, ?_⟩
  constructor <;> intro h <;> linarith

/-- Exchanging N with the endpoints silently gives a different function call. -/
theorem parameter_order :
    trapezoidal_error (fun x : ℝ => x^2) 0 1 1 = 0 ∧
    trapezoidal_error (fun x : ℝ => x^2) 1 0 1 = 1/6 := by
  refine ⟨trapezoidal_error_eq _ _ _, ?_⟩
  simpa using (quadratic_iff (N := 1) (ε := 1) (by decide) (by norm_num)).1

/-- A strictly convex witness when the zero function is inadmissible.
    M = 1 is an upper bound for the absolute second derivative. -/
theorem strict_counterexample :
    let f := fun x : ℝ => (1/8 : ℝ) / 2 * x^2
    StrictConvexOn ℝ Set.univ f ∧ Admissible 0 1 1 f ∧
    (∀ n : ℕ, 0 < n → trapezoidal_error f n 0 1 = 1 / (96 * (n : ℝ)^2)) ∧
    |trapezoidal_error f 1 0 1| ≤ 1/48 ∧
    ¬ (1 : ℝ) ≤ Real.sqrt (12*(1/48)/((1-0)*1)) := by
  dsimp only
  refine ⟨?_, ?_, ?_, ?_, ?_⟩
  · refine ⟨convex_univ, ?_⟩
    intro x _ y _ hxy u v hu hv huv
    simp only [smul_eq_mul]
    have pos : 0 < u * v * (x-y)^2 / 16 := by
      have h := sq_pos_of_ne_zero (sub_ne_zero.mpr hxy)
      positivity
    rw [show v = 1 - u by linarith] at pos ⊢
    linarith only [pos]
  · have small := extremizer (a := 0) (b := 1) (M := 1/8) (by norm_num) (by norm_num)
    exact ⟨small.1, fun x hx => le_trans (small.2 x hx) (by norm_num)⟩
  · intro n hn
    rw [attained 0 1 (1/8) hn]
    have hn' : 0 < (n : ℝ) := by exact_mod_cast hn
    field_simp
    ring
  · rw [attained 0 1 (1/8) (by decide : 0 < (1 : ℕ))]
    norm_num
  · rw [Real.le_sqrt (by norm_num) (by norm_num)]
    norm_num

#print axioms strict_counterexample
#print axioms parameter_order
#print axioms estimate
#print axioms threshold
#print axioms sufficient
#print axioms attained
#print axioms extremizer
#print axioms uniform_iff
#print axioms fixed_counterexample
#print axioms quadratic_iff
end MeshReview
