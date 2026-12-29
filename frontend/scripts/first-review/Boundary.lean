import Mathlib.Basic.Real.Basic
import Mathlib.Order.Interval.Set.Basic
import Mathlib.Tactic.Linarith
import Mathlib.Tactic.Positivity
import Mathlib.Tactic.NormNum
import Mathlib.Tactic.Ring

namespace BoundaryReview

/-- Rearrangement, valid even when the coefficient is zero. -/
theorem rearrange (L h u v : ℝ) : u ≤ v + h * L * u ↔ u * (1 - h * L) ≤ v := by
  constructor <;> intro h0 <;> linarith

/-- Only these two conditions are used in the division step. -/
theorem divide (L h u v : ℝ) (small : h * L < 1) (prior : u ≤ v + h * L * u) :
    u ≤ v / (1 - h * L) := by
  exact (le_div_iff₀ (sub_pos.mpr small)).mpr ((rearrange L h u v).mp prior)

theorem strict_bound (L h u v : ℝ) (hL : 0 < L) (limit : h < 1 / L)
    (prior : u ≤ v + h * L * u) : u ≤ v / (1 - h * L) :=
  divide L h u v ((lt_div_iff₀ hL).mp limit) prior

/-- Sharp condition for a guarantee for all nonnegative u,v. -/
theorem sharp (L h : ℝ) :
    (∀ u v : ℝ, 0 ≤ u → 0 ≤ v → u ≤ v + h * L * u → u ≤ v / (1 - h * L)) ↔ h * L < 1 := by
  constructor
  · intro ok
    by_contra! large
    have bad := ok 1 0 zero_le_one le_rfl (by simpa using large)
    norm_num at bad
  · intro small u v _ _ prior
    exact divide L h u v small prior

/-- Lean uses total division. Ordinary real division needs a nonzero denominator. -/
theorem at_one (L h u v : ℝ) (eq : h * L = 1) (hu : 0 ≤ u) :
    (u ≤ v + h * L * u ↔ 0 ≤ v) ∧ (u ≤ v / (1 - h * L) ↔ u = 0) := by
  rw [rearrange, eq]
  simp [le_antisymm_iff, hu]

theorem no_upper_bound (L h v : ℝ) (eq : h * L = 1) (hv : 0 ≤ v) (M : ℝ) :
    ∃ u : ℝ, 0 ≤ u ∧ u ≤ v + h * L * u ∧ M < u := by
  refine ⟨max 0 M + 1, ?_, ?_, ?_⟩
  · linarith [le_max_left (0 : ℝ) M]
  · rw [eq, one_mul]
    linarith
  · linarith [le_max_right (0 : ℝ) M]

theorem closed_fails : ¬ (∀ L h u v : ℝ, 0 < L → 0 < h → h ≤ 1 / L →
    0 ≤ u → 0 ≤ v → u ≤ v + h * L * u → u ≤ v / (1 - h * L)) := by
  intro ok
  have bad := ok 1 1 1 0 (by norm_num) (by norm_num) (by norm_num) (by norm_num) (by norm_num) (by norm_num)
  norm_num at bad

inductive Bound where
  | strict | closed | product
  deriving DecidableEq

def limit (b : Bound) (L h : ℝ) : Prop :=
  match b with
  | .strict => h < 1 / L
  | .closed => h ≤ 1 / L
  | .product => h * L < 1

/-- The five flags are the four sign restrictions and the starting inequality. -/
def Valid (b : Bound) (pL ph pu pv prior : Bool) : Prop :=
  ∀ L h u v : ℝ, limit b L h → (pL = true → 0 < L) → (ph = true → 0 < h) →
    (pu = true → 0 ≤ u) → (pv = true → 0 ≤ v) → (prior = true → u ≤ v + h * L * u) →
    u ≤ v / (1 - h * L)

theorem classify (b : Bound) (pL ph pu pv prior : Bool) :
    Valid b pL ph pu pv prior ↔ prior = true ∧
      (b = .product ∨ b = .strict ∧ (pL = true ∨ ph = true)) := by
  constructor
  · intro ok
    constructor
    · by_contra off
      have bad := ok 1 (1/2) 1 0 (by cases b <;> norm_num [limit])
        (by intros; norm_num) (by intros; norm_num) (by intros; norm_num) (by intros; norm_num)
        (fun on => (off on).elim)
      norm_num at bad
    · cases b with
      | product => exact Or.inl rfl
      | closed =>
        have bad := ok 1 1 1 0 (by norm_num [limit]) (by intros; norm_num) (by intros; norm_num)
          (by intros; norm_num) (by intros; norm_num) (by intros; norm_num)
        norm_num at bad
      | strict =>
        refine Or.inr ⟨rfl, ?_⟩
        by_contra! off
        have bad := ok (-1) (-2) 1 0 (by norm_num [limit]) (fun on => (off.1 on).elim)
          (fun on => (off.2 on).elim) (by intros; norm_num) (by intros; norm_num) (by intros; norm_num)
        norm_num at bad
  · rintro ⟨on, rfl | ⟨rfl, pos⟩⟩ L h u v bound hL hh _ _ initial
    · exact divide L h u v bound (initial on)
    · change h < 1 / L at bound
      have posL : 0 < L := by
        rcases pos with yes | yes
        · exact hL yes
        · have inv : 0 < 1 / L := lt_trans (hh yes) bound
          simpa using inv
      exact strict_bound L h u v posL bound (initial on)

theorem euler (lam h : ℝ) (hlam : 0 < lam) (hh : 0 < h) :
    |1 - lam * h| < 1 ↔ h < 2 / lam := by
  rw [abs_lt, lt_div_iff₀ hlam]
  have hp := mul_pos hlam hh
  constructor
  · rintro ⟨a, _⟩
    linarith
  · intro a
    constructor <;> linarith

theorem euler_closed_fails : ¬ (∀ lam h : ℝ, 0 < lam → 0 < h → (|1 - lam * h| < 1 ↔ h ≤ 2 / lam)) := by
  intro ok
  have bad := ok 2 1 (by norm_num) (by norm_num)
  norm_num at bad

theorem heat_zero (κ dx u v w : ℝ) :
    let r := κ * 0 / dx ^ 2
    r * u + (1 - 2 * r) * v + r * w = v := by simp

theorem heat (κ dx dt : ℝ) (hk : 0 < κ) (hx : 0 < dx) (ht : 0 ≤ dt) :
    let r := κ * dt / dx ^ 2
    (∀ u v w : ℝ, u ∈ Set.Icc (0 : ℝ) 1 → v ∈ Set.Icc (0 : ℝ) 1 → w ∈ Set.Icc (0 : ℝ) 1 →
      r * u + (1 - 2 * r) * v + r * w ∈ Set.Icc (0 : ℝ) 1) ↔ 2 * κ * dt ≤ dx ^ 2 := by
  intro r
  have nonneg : 0 ≤ r := by unfold r; positivity
  have threshold : 2 * r ≤ 1 ↔ 2 * κ * dt ≤ dx ^ 2 := by
    unfold r
    rw [← mul_div_assoc, div_le_one (by positivity : 0 < dx ^ 2), mul_assoc]
  rw [← threshold]
  constructor
  · intro ok
    have test := ok 0 1 0 (by simp) (by simp) (by simp)
    linarith [test.1]
  · intro lim u v w hu hv hw
    have middle := sub_nonneg.mpr lim
    constructor
    · exact add_nonneg (add_nonneg (mul_nonneg nonneg hu.1) (mul_nonneg middle hv.1)) (mul_nonneg nonneg hw.1)
    · have upper := add_le_add (add_le_add (mul_le_mul_of_nonneg_left hu.2 nonneg)
        (mul_le_mul_of_nonneg_left hv.2 middle)) (mul_le_mul_of_nonneg_left hw.2 nonneg)
      linarith

#print axioms rearrange
#print axioms divide
#print axioms strict_bound
#print axioms sharp
#print axioms at_one
#print axioms no_upper_bound
#print axioms closed_fails
#print axioms classify
#print axioms euler
#print axioms euler_closed_fails
#print axioms heat_zero
#print axioms heat

end BoundaryReview
