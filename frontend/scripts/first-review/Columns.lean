import Mathlib.Tactic.Linarith
import Mathlib.Tactic.Ring

/- Dinh and Ip, arXiv 2602.21902v1, Proposition 3.3 (23) to Theorem 3.4.
   The recurrence is assumed only on interior indices. Integer values make
   the subtraction literal. No fact about the underlying surface is assumed. -/
namespace PaperReview

theorem indices (j l : ℕ) (hj : 1 ≤ j) (hl : j + 2 ≤ l) :
    1 ≤ l - 2 ∧ j + 1 ≤ l - 1 ∧ j ≤ l - 1 ∧ j ≤ l - 2 := by omega

theorem diagonal_outside (j : ℕ) (hj : 1 ≤ j) : ¬ j ≤ j + 1 - 2 := by omega

theorem difference (j l w : ℤ) :
    1 + w + j * (l - j) - j * (l - j - 1) = 1 + j + w := by ring

theorem exponents (a : ℕ → ℕ → ℤ)
    (first : ∀ i, 1 ≤ i → a i 1 = i)
    (diagonal : ∀ i, 1 ≤ i → a i i = i)
    (recurrence : ∀ n k, 1 ≤ n → 2 ≤ k → k ≤ n + 1 →
      a (n + 2) k = 1 + a (n + 1) k + a (n + 1) (k - 1) - a n (k - 1))
    (j : ℕ) (hj : 1 ≤ j) : ∀ i, j ≤ i → a i j = (j : ℤ) * (i - (j : ℤ) + 1) := by
  induction j, hj using Nat.le_induction with
  | base => intro i hi; rw [first i hi]; push_cast; ring
  | succ j hj column =>
    intro l hl
    induction l, hl using Nat.le_induction with
    | base => rw [diagonal (j + 1) (by omega)]; ring
    | succ l hl row =>
      have step := recurrence (l - 1) (j + 1) (by omega) (by omega) (by omega)
      rw [show l - 1 + 2 = l + 1 by omega, show l - 1 + 1 = l by omega,
        Nat.add_sub_cancel, row, column l (by omega), column (l - 1) (by omega)] at step
      rw [step, Int.ofNat_sub (by omega : 1 ≤ l)]
      push_cast
      ring

#print axioms indices
#print axioms diagonal_outside
#print axioms difference
#print axioms exponents
end PaperReview
