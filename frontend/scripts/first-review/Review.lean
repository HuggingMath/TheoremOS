import Mathlib.Data.Nat.GCD.Basic
import Mathlib.Tactic.Ring

/-!
Dinh and Ip, arXiv:2602.21902v1, Prop. 2.10, Prop. 3.1(a), §4.4 and Ex. 4.20.
The formal statements cover the arithmetic and the indicated local identities.
The geometric interpretation and the sparse expansions are separate checks.
-/
namespace FirstReview

/-- Apply the forward continuant recurrence, given its current and previous values. -/
def run (u v : ℕ) : List ℕ → ℕ
  | [] => u
  | p :: ps => run (p*u + v) u ps

/-- Numerator and denominator of the tail, before adding the leading 1.
The empty tail is the initializer (1,0). -/
def tail : List ℕ → ℕ × ℕ
  | [] => (1,0)
  | p :: ps => (p*(tail ps).1 + (tail ps).2, (tail ps).1)

theorem linear (ps : List ℕ) (u v : ℕ) :
    run u v ps = u*(tail ps).1 + v*(tail ps).2 := by
  induction ps generalizing u v with
  | nil => simp [run, tail]
  | cons p ps ih =>
    simp only [run, tail, ih]
    ring

theorem primitive (ps : List ℕ) (d : ℕ)
    (h : d ∣ (tail ps).1) (k : d ∣ (tail ps).2) : d = 1 := by
  induction ps with
  | nil => exact Nat.dvd_one.mp h
  | cons p ps ih =>
    change d ∣ (tail ps).1 at k
    have hm : d ∣ p*(tail ps).1 := dvd_mul_of_dvd_right k p
    exact ih k ((Nat.dvd_add_iff_right hm).mpr h)

theorem reduced (ps : List ℕ) : Nat.Coprime (run 1 1 ps) (run 1 0 ps) := by
  simp only [linear, one_mul, zero_mul, add_zero, Nat.coprime_iff_gcd_eq_one]
  exact primitive ps _ (Nat.gcd_dvd_right _ _)
    ((Nat.dvd_add_iff_right (Nat.gcd_dvd_right _ _)).mpr (Nat.gcd_dvd_left _ _))

theorem positive_denominator (ps : List ℕ) (positive : ∀ p ∈ ps, 0 < p) :
    0 < run 1 0 ps := by
  simp only [linear, one_mul, zero_mul, add_zero]
  induction ps with
  | nil => exact Nat.zero_lt_one
  | cons p ps ih =>
    exact Nat.add_pos_left (Nat.mul_pos (positive p (by simp))
      (ih (fun x hx => positive x (by simp [hx])))) _

/-- Feeding a terminal zero to the recurrence discards the last genuine digit. -/
theorem terminal_zero (ps : List ℕ) (p u v : ℕ) :
    run u v (ps ++ [p, 0]) = run u v ps := by
  induction ps generalizing u v with
  | nil => simp [run]
  | cons q ps ih => simp only [List.cons_append, run, ih]

/-- At all seed variables equal to one, the two adjacent face counts are u²+uw
and w²+uw. Adding them updates the diagonal count. -/
theorem count_flip (u w : ℕ) :
    u^2 + u*w = u*(u+w) ∧ w^2 + u*w = w*(u+w) ∧
    (u^2 + u*w) + (w^2 + u*w) = (u+w)^2 := by
  constructor
  · ring
  constructor <;> ring

/-- The endpoint adjacent to V₄ in Proposition 3.1(a), denominators cleared.
The other endpoint follows by exchanging A and C. -/
theorem local_flip {R : Type*} [CommSemiring R]
    (x1 x2 x3 x4 y1 y2 y3 y6 y7 y8 l r z : R)
    (hl : x1*l = y3*x4 + y2*x3) (hr : x2*r = y6*x4 + y7*x3)
    (hz : x4*z = y8*l + y1*r) :
    x1*x2*x4*z = y3*y8*x2*x4 + y1*y6*x1*x4 + y2*y8*x3*x2 + y1*y7*x3*x1 := by
  calc
    _ = x1*x2*(x4*z) := by ring
    _ = y8*x2*(x1*l) + y1*x1*(x2*r) := by rw [hz]; ring
    _ = _ := by rw [hl, hr]; ring

/-- The normalized list is the one in §4.4. The last component of the paired
polygon notation in Example 4.20 is padding. -/
theorem example420 :
    run 1 1 [2,3,3,1,3] = 162 ∧ run 1 0 [2,3,3,1,3] = 113 ∧
    run 1 1 [2,3,3,1] = 43 ∧ run 1 1 [2,3,3,1,3,0] = 43 ∧
    (run 1 1 [2,3,3,1,3])^2 = 26244 ∧
    (run 1 1 [2,3,3,1,3]) * (run 1 1 [2,3,3,1]) = 6966 := by
  exact ⟨rfl, rfl, rfl, rfl, rfl, rfl⟩

/-- The two consecutive entries of the same continuant recurrence. -/
def state (u v : ℕ) : List ℕ → ℕ × ℕ
  | [] => (u,v)
  | p :: ps => state (p*u+v) u ps

theorem project (ps : List ℕ) (u v : ℕ) : run u v ps = (state u v ps).1 := by
  induction ps generalizing u v with
  | nil => rfl
  | cons p ps ih => exact ih (p*u+v) u

theorem snoc (ps : List ℕ) (p u v : ℕ) : state u v (ps ++ [p]) =
    (p * (state u v ps).1 + (state u v ps).2, (state u v ps).1) := by
  induction ps generalizing u v with
  | nil => rfl
  | cons q ps ih => exact ih (q*u+v) u

/-- Each transfer matrix [[p,1],[1,0]] is symmetric. -/
theorem transpose (ps : List ℕ) (u v a b : ℕ) :
    (state u v ps).1*a + (state u v ps).2*b =
      u*(state a b ps.reverse).1 + v*(state a b ps.reverse).2 := by
  induction ps generalizing u v with
  | nil => rfl
  | cons p ps ih =>
    simp only [state, List.reverse_cons, snoc]
    rw [ih]
    ring

/-- Arithmetic test for traversing the strip from the opposite endpoint.
This alone does not identify two triangulations. -/
theorem endpoint_exchange (middle : List ℕ) (a b : ℕ) :
    run 1 1 (a :: (middle ++ [b+1])) = run 1 1 (b :: (middle.reverse ++ [a+1])) := by
  simp only [run, mul_one, project, snoc]
  have h := transpose middle (a+1) 1 (b+1) 1
  simpa only [mul_one, one_mul, mul_comm (b+1)] using h

theorem literal_reversal :
    run 1 1 [3,1,3,3,2] = 143 ∧ run 1 0 [3,1,3,3,2] = 113 ∧
    (run 1 1 [3,1,3,3,2])^2 = 20449 ∧
    (run 1 1 [2,3,3,1,3])^2 ≠ (run 1 1 [3,1,3,3,2])^2 ∧
    run 1 1 [2,3,3,1,3] = run 1 1 [2,1,3,3,3] := by
  refine ⟨rfl, rfl, rfl, ?_, endpoint_exchange [3,3,1] 2 2⟩
  decide

/-- Renaming every term in a list preserves its length, with multiplicity. -/
theorem renaming_obstruction {α β : Type*} (f : α → β) (xs : List α) (ys : List β)
    (h : xs.length = (run 1 1 [2,3,3,1,3])^2)
    (k : ys.length = (run 1 1 [3,1,3,3,2])^2) : xs.map f ≠ ys := by
  intro heq
  have e := congrArg List.length heq
  rw [List.length_map, h, k] at e
  exact literal_reversal.2.2.2.1 e

#print axioms endpoint_exchange
#print axioms literal_reversal
#print axioms renaming_obstruction
#print axioms reduced
#print axioms positive_denominator
#print axioms terminal_zero
#print axioms count_flip
#print axioms local_flip
#print axioms example420
end FirstReview
