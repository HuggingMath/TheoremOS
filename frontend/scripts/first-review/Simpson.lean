import Mathlib.Analysis.SpecialFunctions.Integrals.Basic
import Mathlib.Tactic.Linarith
import Mathlib.Tactic.NormNum
import Mathlib.Tactic.Positivity
import Mathlib.Tactic.Ring

namespace SimpsonReview

/-- The right endpoint after all complete pairs, with natural-number division. -/
noncomputable def stop (N : ℕ) : ℝ := 2 * ((N / 2 : ℕ) : ℝ) * (1 / (N : ℝ))

theorem cover_iff (N : ℕ) (hN : 2 ≤ N) : stop N = 1 ↔ Even N := by
  have hp : (0 : ℝ) < N := by exact_mod_cast (show 0 < N by omega)
  rw [stop, ← mul_div_assoc, mul_one, div_eq_one_iff_eq hp.ne']
  have cast : 2 * ((N / 2 : ℕ) : ℝ) = (N : ℝ) ↔ 2 * (N / 2) = N := by norm_cast
  rw [cast]
  constructor
  · intro h
    exact ⟨N / 2, by omega⟩
  · rintro ⟨m, hm⟩
    omega

/-- Each additional Simpson pair adds the integral over that pair plus 4 h^5 / 15. -/
theorem pairs (m : ℕ) (h : ℝ) :
    h / 3 * (∑ j ∈ Finset.range m,
      ((2 * (j : ℝ) * h) ^ 4 + 4 * ((2 * (j : ℝ) + 1) * h) ^ 4 + ((2 * (j : ℝ) + 2) * h) ^ 4)) =
    (2 * (m : ℝ) * h) ^ 5 / 5 + (2 * (m : ℝ) * h) * (2 * h ^ 4 / 15) := by
  induction m with
  | zero => simp
  | succ m ih =>
    rw [Finset.sum_range_succ, mul_add, ih, Nat.cast_succ]
    ring

/-- The quartic error claim, retaining the whole integral even for odd N. -/
def Claim (N : ℕ) : Prop :=
  let h : ℝ := 1 / (N : ℝ)
  let q : ℝ → ℝ := fun x => x ^ 4
  h / 3 * (∑ j ∈ Finset.range (N / 2),
    (q (2 * (j : ℝ) * h) + 4 * q ((2 * (j : ℝ) + 1) * h) + q ((2 * (j : ℝ) + 2) * h))) -
  (∫ x in (0 : ℝ)..1, q x) = 2 * h ^ 4 / 15

theorem error_iff (N : ℕ) (hN : 2 ≤ N) : Claim N ↔ Even N := by
  have hp : (0 : ℝ) < N := by exact_mod_cast (show 0 < N by omega)
  have ht : stop N ≤ 1 := by
    rw [stop, ← mul_div_assoc, mul_one, div_le_one hp]
    exact_mod_cast (show 2 * (N / 2) ≤ N by omega)
  have h0 : 0 ≤ stop N := by
    unfold stop
    positivity
  unfold Claim
  dsimp only
  rw [pairs, integral_pow, ← cover_iff N hN]
  change stop N ^ 5 / 5 + stop N * (2 * (1 / (N : ℝ)) ^ 4 / 15) - _ = _ ↔ _
  norm_num
  constructor
  · intro eq
    by_contra ne
    have lt := lt_of_le_of_ne ht ne
    have p : stop N ^ 5 < 1 := pow_lt_one₀ h0 lt (by decide)
    have small := mul_le_of_le_one_left (show (0 : ℝ) ≤ 2 * (1 / (N : ℝ)) ^ 4 / 15 by positivity) ht
    norm_num at small
    linarith
  · intro eq
    rw [eq]
    ring

/-- An explicit statement for use with an existing quartic Simpson draft. -/
theorem quartic (N : ℕ) (hEven : Even N) (hN : 2 ≤ N) :
    let h : ℝ := 1 / (N : ℝ)
    let q : ℝ → ℝ := fun x => x ^ 4
    h / 3 * (∑ j ∈ Finset.range (N / 2),
      (q (2 * (j : ℝ) * h) + 4 * q ((2 * (j : ℝ) + 1) * h) + q ((2 * (j : ℝ) + 2) * h))) -
    (∫ x in (0 : ℝ)..1, q x) = 2 * h ^ 4 / 15 :=
  (error_iff N hN).mpr hEven

theorem three_values :
    (1 / 3 : ℝ) / 3 * (0 ^ 4 + 4 * (1 / 3) ^ 4 + (2 / 3) ^ 4) -
      (∫ x in (0 : ℝ)..1, x ^ 4) = -629 / 3645 ∧
    2 * (1 / 3 : ℝ) ^ 4 / 15 = 2 / 1215 := by
  norm_num [integral_pow]

theorem three : stop 3 = 2 / 3 ∧ ¬ Claim 3 := by
  constructor
  · norm_num [stop]
  · norm_num [Claim, integral_pow, Finset.sum_range_succ]

theorem refute : ¬ (∀ (N : ℕ), 2 ≤ N → Claim N) := by
  intro all
  exact three.2 (all 3 (by decide))

#print axioms cover_iff
#print axioms pairs
#print axioms error_iff
#print axioms quartic
#print axioms three_values
#print axioms three
#print axioms refute

end SimpsonReview
