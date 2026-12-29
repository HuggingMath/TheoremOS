theorem no_surjection (α : Type) (f : α → α → Prop) :
    ¬ (∀ p : α → Prop, ∃ x, f x = p) := by
  intro surj
  obtain ⟨x, hx⟩ := surj (fun a => ¬ f a a)
  have diag : f x x ↔ ¬ f x x := Iff.of_eq (congrFun hx x)
  have missing : ¬ f x x := fun h => diag.mp h h
  exact missing (diag.mpr missing)

theorem no_injection (α : Type) (g : (α → Prop) → α) :
    ¬ (∀ p q, g p = g q → p = q) := by
  intro inj
  let f := fun x a => ∃ p, g p = x ∧ p a
  apply no_surjection α f
  intro p
  refine ⟨g p, ?_⟩
  funext a
  apply propext
  constructor
  · rintro ⟨q, hq, ha⟩
    exact (inj q p hq) ▸ ha
  · intro ha
    exact ⟨p, rfl, ha⟩

#print axioms no_surjection
#print axioms no_injection
