import Mathlib.Basic.Real.Basic
import Mathlib.Tactic.Linarith
import Mathlib.Tactic.NormNum

namespace AdvectionReview

theorem weights (s : ℝ) :
    (0 ≤ (1 + s) / 2 ∧ 0 ≤ (1 - s) / 2) ↔ -1 ≤ s ∧ s ≤ 1 := by
  constructor <;> rintro ⟨a, b⟩ <;> constructor <;> linarith

theorem upper (s : ℝ) (h : 0 ≤ (1 + s) / 2 ∧ 0 ≤ (1 - s) / 2) : s ≤ 1 :=
  ((weights s).mp h).2

/-- With only the upper restriction available, the lower restriction is exact. -/
theorem lower (s : ℝ) (hs : s ≤ 1) :
    (0 ≤ (1 + s) / 2 ∧ 0 ≤ (1 - s) / 2) ↔ -1 ≤ s := by
  rw [weights, and_iff_left hs]

theorem gap (s : ℝ) :
    (s ≤ 1 ∧ ¬ (0 ≤ (1 + s) / 2 ∧ 0 ≤ (1 - s) / 2)) ↔ s < -1 := by
  rw [weights]
  constructor
  · rintro ⟨h, bad⟩
    exact lt_of_not_ge (fun bound => bad ⟨bound, h⟩)
  · intro h
    exact ⟨by linarith, fun good => (not_le_of_gt h) good.1⟩

/-- Any constant lower cut below -1 still permits a failing midpoint. -/
theorem midpoint (a : ℝ) (ha : a < -1) :
    ∃ s : ℝ, a < s ∧ s ≤ 1 ∧ ¬ (0 ≤ (1 + s) / 2 ∧ 0 ≤ (1 - s) / 2) := by
  exact ⟨(a - 1) / 2, by linarith, (gap _).mpr (by linarith)⟩

theorem threshold (a : ℝ) :
    (∀ s : ℝ, a < s → s ≤ 1 → 0 ≤ (1 + s) / 2 ∧ 0 ≤ (1 - s) / 2) ↔ -1 ≤ a := by
  constructor
  · intro ok
    by_contra! small
    obtain ⟨s, ha, hs, bad⟩ := midpoint a small
    exact bad (ok s ha hs)
  · intro ha s lo hi
    exact (lower s hi).mpr (le_trans ha lo.le)

theorem transport (c τ dx : ℝ) (hdx : 0 < dx) :
    let s := c * τ / dx
    (0 ≤ (1 + s) / 2 ∧ 0 ≤ (1 - s) / 2) ↔ |c * τ| ≤ dx := by
  dsimp
  rw [weights, abs_le, le_div_iff₀ hdx, div_le_iff₀ hdx, neg_one_mul, one_mul]

theorem signed_fails : ¬ (∀ c τ dx : ℝ, 0 < τ → 0 < dx →
    let s := c * τ / dx
    (0 ≤ (1 + s) / 2 ∧ 0 ≤ (1 - s) / 2) ↔ c * τ ≤ dx) := by
  intro ok
  have bad := ok (-1) 1 (1 / 2) (by norm_num) (by norm_num)
  norm_num at bad

#print axioms weights
#print axioms upper
#print axioms lower
#print axioms gap
#print axioms midpoint
#print axioms threshold
#print axioms transport
#print axioms signed_fails

end AdvectionReview
