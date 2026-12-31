import ProofBench.Mathlib_Problems.Combinatorics.SimpleGraph.Tangle
import Mathlib.Data.Fintype.Powerset
import Mathlib.Data.Fintype.Sum
import Mathlib.Data.Fintype.Pi
import Mathlib.Data.Fintype.BigOperators
import Mathlib.Data.Fintype.EquivFin
import Mathlib.Algebra.Order.BigOperators.Group.Finset

open SimpleGraph

universe u

/-- Disproof polarity: some finite graph has a tangle that no vertex set
decides by majority vote. -/
theorem P066_disprove :
    ¬ ∀ (V : Type u) [Fintype V] [DecidableEq V] (G : SimpleGraph V)
      (k : ℕ) (τ : G.Tangle k),
      ∃ X : Finset V, τ.IsDecidedBy X := by
  intro hall
  have votes {W : Type u} [Fintype W] [DecidableEq W] {H : SimpleGraph W}
      {k : ℕ} {τ : H.Tangle k} {X : Finset W} (hx : τ.IsDecidedBy X)
      {s : H.Separation} (hs : s ∈ τ.orientations) :
      ((s.A \ s.B) ∩ X).card < ((s.B \ s.A) ∩ X).card := by
    have ht := hx hs
    rw [show (s.A \ s.B) ∩ X = (s.A ∩ X) \ (s.B ∩ X) by
          ext v; simp; tauto,
        show (s.B \ s.A) ∩ X = (s.B ∩ X) \ (s.A ∩ X) by
          ext v; simp; tauto]
    have ha := Finset.card_sdiff_add_card_inter (s.A ∩ X) (s.B ∩ X)
    have hb := Finset.card_sdiff_add_card_inter (s.B ∩ X) (s.A ∩ X)
    rw [Finset.inter_comm (s.B ∩ X) (s.A ∩ X)] at hb
    omega
  classical
  have arcBound {I : Type} [DecidableEq I] (E : Finset (I × I))
      (hout : ∀ i : I, (E.filter (fun arc => arc.1 = i)).card = 5)
      (hinc : ∀ i : I, (E.filter (fun arc => arc.2 = i)).card = 5)
      (hsym : ∀ arc ∈ E, (arc.2, arc.1) ∈ E)
      (left right : Finset (I × I)) (hl : left ⊆ E) (hr : right ⊆ E)
      (hnl : left.Nonempty) (hnr : right.Nonempty)
      (cross : ∀ a ∈ left, ∀ b ∈ right, a.1 = b.2 ∨ a.2 = b.1) :
      left.card + right.card ≤ 10 ∧
      (left.card + right.card = 10 →
        ∃ i, E.filter (fun arc => arc.1 = i) ⊆ left ∨
          E.filter (fun arc => arc.1 = i) ⊆ right) ∧
      (2 ≤ right.card → left.card ≤ 5) ∧ (2 ≤ left.card → right.card ≤ 5) := by
    let out := fun i : I => E.filter (fun arc => arc.1 = i)
    let inc := fun i : I => E.filter (fun arc => arc.2 = i)
    have small (S T : Finset (I × I)) (hS : S ⊆ E) (hT : T ⊆ E)
        (hST : ∀ a ∈ S, ∀ b ∈ T, a.1 = b.2 ∨ a.2 = b.1)
        (ht : T.Nonempty) :
        S.card ≤ 9 ∧ (S.card = 9 → ∃ i, out i ⊆ S) := by
      obtain ⟨b, hb⟩ := ht
      have hsub : S ⊆ out b.2 ∪ inc b.1 := by
        intro a ha
        rcases hST a ha b hb with heq | heq
        · exact Finset.mem_union_left _ (Finset.mem_filter.mpr ⟨hS ha, heq⟩)
        · exact Finset.mem_union_right _ (Finset.mem_filter.mpr ⟨hS ha, heq⟩)
      have hp : 0 < (out b.2 ∩ inc b.1).card :=
        Finset.card_pos.mpr ⟨(b.2,b.1), Finset.mem_inter.mpr
          ⟨Finset.mem_filter.mpr ⟨hsym b (hT hb), rfl⟩,
           Finset.mem_filter.mpr ⟨hsym b (hT hb), rfl⟩⟩⟩
      have hc := Finset.card_union_add_card_inter (out b.2) (inc b.1)
      have ho : (out b.2).card = 5 := hout _
      have hi : (inc b.1).card = 5 := hinc _
      have hs := Finset.card_le_card hsub
      refine ⟨by omega, fun he => ⟨b.2, ?_⟩⟩
      rw [Finset.eq_of_subset_of_card_le hsub (by omega)]
      exact Finset.subset_union_left
    have large (S T : Finset (I × I)) (hS : S ⊆ E) (hT : T ⊆ E)
        (hST : ∀ a ∈ S, ∀ b ∈ T, a.1 = b.2 ∨ a.2 = b.1)
        (hs : 2 < S.card) (ht : 1 < T.card) :
        ∃ i, (S ⊆ out i ∧ T ⊆ inc i) ∨ (T ⊆ out i ∧ S ⊆ inc i) := by
      obtain ⟨b, hb, c, hc, hne⟩ := Finset.one_lt_card.mp ht
      by_cases h1 : b.1 = c.1
      · have h2 : b.2 ≠ c.2 := fun h => hne (Prod.ext h1 h)
        have sub : S ⊆ inc b.1 := by
          intro a ha
          exact Finset.mem_filter.mpr ⟨hS ha, by
            rcases hST a ha b hb with he | he
            · rcases hST a ha c hc with hf | hf
              · exact (h2 (he.symm.trans hf)).elim
              · exact hf.trans h1.symm
            · exact he⟩
        refine ⟨b.1, Or.inr ⟨?_, sub⟩⟩
        intro d hd
        refine Finset.mem_filter.mpr ⟨hT hd, ?_⟩
        by_contra hn
        have hh : S ⊆ {(d.2,b.1)} := by
          intro a ha
          have hsec := (Finset.mem_filter.mp (sub ha)).2
          exact Finset.mem_singleton.mpr (Prod.ext
            ((hST a ha d hd).resolve_right (fun h => hn (h.symm.trans hsec))) hsec)
        have hcard := Finset.card_le_card hh
        simp at hcard
        omega
      by_cases h2 : b.2 = c.2
      · have sub : S ⊆ out b.2 := by
          intro a ha
          exact Finset.mem_filter.mpr ⟨hS ha, by
            rcases hST a ha b hb with he | he
            · exact he
            · rcases hST a ha c hc with hf | hf
              · exact hf.trans h2.symm
              · exact (h1 (he.symm.trans hf)).elim⟩
        refine ⟨b.2, Or.inl ⟨sub, ?_⟩⟩
        intro d hd
        refine Finset.mem_filter.mpr ⟨hT hd, ?_⟩
        by_contra hn
        have hh : S ⊆ {(b.2,d.1)} := by
          intro a ha
          have hfst := (Finset.mem_filter.mp (sub ha)).2
          exact Finset.mem_singleton.mpr (Prod.ext hfst
            ((hST a ha d hd).resolve_left (fun h => hn (h.symm.trans hfst))))
        have hcard := Finset.card_le_card hh
        simp at hcard
        omega
      have hh : S ⊆ {(b.2,c.1),(c.2,b.1)} := by
        intro a ha
        simp only [Finset.mem_insert, Finset.mem_singleton]
        rcases hST a ha b hb with he | he <;> rcases hST a ha c hc with hf | hf
        · exact (h2 (he.symm.trans hf)).elim
        · exact Or.inl (Prod.ext he hf)
        · exact Or.inr (Prod.ext hf he)
        · exact (h1 (he.symm.trans hf)).elim
      have hcard := Finset.card_le_card hh
      have hu := Finset.card_insert_le (b.2,c.1) {(c.2,b.1)}
      rw [Finset.card_singleton] at hu
      omega
    have solve (S T : Finset (I × I)) (hS : S ⊆ E) (hT : T ⊆ E)
        (hST : ∀ a ∈ S, ∀ b ∈ T, a.1 = b.2 ∨ a.2 = b.1)
        (ht : T.Nonempty) (he : T.card ≤ S.card) :
        S.card + T.card ≤ 10 ∧ (S.card + T.card = 10 →
          ∃ i, out i ⊆ S ∨ out i ⊆ T) := by
      obtain ⟨h9, hfull⟩ := small S T hS hT hST ht
      by_cases h : S.card + T.card < 10
      · exact ⟨by omega, by omega⟩
      by_cases h1 : T.card ≤ 1
      · obtain ⟨i, hi⟩ := hfull (by omega)
        exact ⟨by omega, fun _ => ⟨i, Or.inl hi⟩⟩
      obtain ⟨i, hi⟩ := large S T hS hT hST (by omega) (by omega)
      have ho : (out i).card = 5 := hout _
      have hinc' : (inc i).card = 5 := hinc _
      rcases hi with ⟨hs,ht'⟩ | ⟨ht',hs⟩
      · have ha := Finset.card_le_card hs
        have hb := Finset.card_le_card ht'
        exact ⟨by omega, fun _ => ⟨i, Or.inl
          (Finset.eq_of_subset_of_card_le hs (by omega)).ge⟩⟩
      · have ha := Finset.card_le_card hs
        have hb := Finset.card_le_card ht'
        exact ⟨by omega, fun _ => ⟨i, Or.inr
          (Finset.eq_of_subset_of_card_le ht' (by omega)).ge⟩⟩
    have bound (S T : Finset (I × I)) (hS : S ⊆ E) (hT : T ⊆ E)
        (hST : ∀ a ∈ S, ∀ b ∈ T, a.1 = b.2 ∨ a.2 = b.1)
        (ht : 2 ≤ T.card) : S.card ≤ 5 := by
      by_contra! hn
      obtain ⟨i, hi⟩ := large S T hS hT hST (by omega) ht
      have ho : (out i).card = 5 := hout _
      have hinc' : (inc i).card = 5 := hinc _
      rcases hi with ⟨hs, _⟩ | ⟨_,hs⟩ <;> have := Finset.card_le_card hs <;> omega
    have rev := fun b hb a ha => (cross a ha b hb).symm.imp Eq.symm Eq.symm
    refine ⟨?_, ?_, bound left right hl hr cross, bound right left hr hl rev⟩ <;>
      rcases le_total right.card left.card with h | h
    · exact (solve left right hl hr cross hnr h).1
    · rw [Nat.add_comm]
      exact (solve right left hr hl rev hnl h).1
    · exact (solve left right hl hr cross hnr h).2
    · have hh := solve right left hr hl rev hnl h
      rw [Nat.add_comm]
      exact fun he => (hh.2 he).imp (fun _ h' => h'.symm)
  have rainbow {I : Type} [DecidableEq I] (E : Finset (I × I))
      (hout : ∀ i : I, (E.filter (fun arc => arc.1 = i)).card = 5)
      (hinc : ∀ i : I, (E.filter (fun arc => arc.2 = i)).card = 5)
      (hsym : ∀ arc ∈ E, (arc.2, arc.1) ∈ E)
      (hne : ∀ arc ∈ E, arc.1 ≠ arc.2)
      (good : (I × I) → (I × I) → Prop)
      (hg : ∀ a b, good a b ↔ a.1 ≠ b.2 ∧ a.2 ≠ b.1)
      (big : Finset (I × I) → Prop)
      (hb : ∀ S, big S ↔ S ⊆ E ∧ 10 ≤ S.card ∧
        ∀ i, ¬ E.filter (fun arc => arc.1 = i) ⊆ S)
      (U V W : Finset (I × I)) (hu : big U) (hv : big V) (hw : big W) :
      ∃ a ∈ U, ∃ b ∈ V, ∃ c ∈ W, good a b ∧ good a c ∧ good b c := by
    classical
    obtain ⟨su,cu,nu⟩ := (hb _).mp hu
    obtain ⟨sv,cv,nv⟩ := (hb _).mp hv
    obtain ⟨sw,cw,nw⟩ := (hb _).mp hw
    obtain ⟨a,ha⟩ := Finset.card_pos.mp (show 0 < U.card by omega)
    let compatible := fun S : Finset (I × I) => S.filter (good a)
    let into := fun S : Finset (I × I) => S.filter (fun d => d.2 = a.1)
    have counts (S : Finset (I × I)) (hs : big S) :
        2 ≤ (compatible S).card ∧ 6 ≤ (compatible S).card + (into S).card := by
      obtain ⟨sub,card,nfull⟩ := (hb _).mp hs
      let bad := S.filter (fun d => ¬ good a d)
      let heads := E.filter (fun d => d.2 = a.1)
      let tails := E.filter (fun d => d.1 = a.2)
      have hd : bad ⊆ heads ∪ tails := by
        intro d h
        obtain ⟨hd,hnd⟩ := Finset.mem_filter.mp h
        rw [hg] at hnd
        simp only [heads,tails,Finset.mem_union,Finset.mem_filter,sub hd,true_and]
        tauto
      have hstrict : bad ≠ heads ∪ tails := by
        intro h
        apply nfull a.2
        have := show bad ⊆ S from Finset.filter_subset _ _
        rw [h] at this
        exact Finset.subset_union_right.trans this
      have hlt := Finset.card_lt_card (show bad ⊂ heads ∪ tails from
        ⟨hd, fun h => hstrict (Finset.Subset.antisymm hd h)⟩)
      have inter : 0 < (heads ∩ tails).card := Finset.card_pos.mpr
        ⟨(a.2,a.1), Finset.mem_inter.mpr ⟨Finset.mem_filter.mpr ⟨hsym a (su ha),rfl⟩,
          Finset.mem_filter.mpr ⟨hsym a (su ha),rfl⟩⟩⟩
      have hc := Finset.card_union_add_card_inter heads tails
      have hh : heads.card = 5 := hinc _
      have ht : tails.card = 5 := hout _
      have hsum : (compatible S).card + bad.card = S.card :=
        Finset.card_filter_add_card_filter_not _
      have hd' : bad ⊆ into S ∪ (tails ∩ S) := by
        intro d h
        have hs' := (Finset.mem_filter.mp h).1
        rcases Finset.mem_union.mp (hd h) with h | h
        · exact Finset.mem_union_left _ (Finset.mem_filter.mpr
            ⟨hs',(Finset.mem_filter.mp h).2⟩)
        · exact Finset.mem_union_right _ (Finset.mem_inter.mpr ⟨h,hs'⟩)
      have hlt' := Finset.card_lt_card (show tails ∩ S ⊂ tails from
        ⟨Finset.inter_subset_left, fun h => nfull a.2 (h.trans Finset.inter_subset_right)⟩)
      have := (Finset.card_le_card hd').trans (Finset.card_union_le _ _)
      omega
    obtain ⟨cv',iv⟩ := counts V hv
    obtain ⟨cw',iw⟩ := counts W hw
    by_contra hn
    have hcross : ∀ b ∈ compatible V, ∀ c ∈ compatible W, b.1 = c.2 ∨ b.2 = c.1 := by
      intro b hbb c hcc
      obtain ⟨vb,ab⟩ := Finset.mem_filter.mp hbb
      obtain ⟨wc,ac⟩ := Finset.mem_filter.mp hcc
      by_contra! h
      exact hn ⟨a,ha,b,vb,c,wc,ab,ac,(hg _ _).mpr h⟩
    have subV : compatible V ⊆ V := Finset.filter_subset _ _
    have subW : compatible W ⊆ W := Finset.filter_subset _ _
    obtain ⟨hle,he,hv5,hw5⟩ := arcBound E hout hinc hsym _ _ (subV.trans sv)
      (subW.trans sw) (Finset.card_pos.mp (by omega)) (Finset.card_pos.mp (by omega)) hcross
    specialize hv5 cw'
    specialize hw5 cv'
    have hlt : (compatible V).card + (compatible W).card < 10 := by
      by_contra! h
      obtain ⟨i,hi⟩ := he (by omega)
      exact hi.elim (fun hs => nv i (hs.trans subV)) (fun hs => nw i (hs.trans subW))
    have many (S T : Finset (I × I)) (hs : S ⊆ E) (ht : T ⊆ E)
        (no : ∀ d ∈ U, ∀ b ∈ S, ∀ c ∈ T, good d b → good d c → good b c → False)
        (pos : 0 < (into S).card) (two : 1 < (into T).card) : False := by
      obtain ⟨b,hb'⟩ := Finset.card_pos.mp pos
      obtain ⟨c,hc,d,hd,hcd⟩ := Finset.one_lt_card.mp two
      obtain ⟨bs,bh⟩ := Finset.mem_filter.mp hb'
      obtain ⟨ct,ch⟩ := Finset.mem_filter.mp hc
      obtain ⟨dt,dh⟩ := Finset.mem_filter.mp hd
      have hsub : U ⊆ E.filter (fun e => e.1 = a.1) ∪ E.filter (fun e => e.2 = b.1) := by
        intro e hu'
        simp only [Finset.mem_union,Finset.mem_filter,su hu',true_and]
        by_contra! h
        have hbe : good e b := (hg _ _).mpr ⟨bh.symm ▸ h.1,h.2⟩
        have aux (f : I × I) (hf : f ∈ T) (hf' : f.2 = a.1) : e.2 = f.1 := by
          by_contra hne'
          apply no e hu' b bs f hf hbe ((hg _ _).mpr ⟨by rw [hf']; exact h.1,hne'⟩)
          rw [hg]
          exact ⟨by rw [hf', ← bh]; exact hne _ (hs bs),
            by rw [bh, ← hf']; exact (hne _ (ht hf)).symm⟩
        exact hcd (Prod.ext ((aux c ct ch).symm.trans (aux d dt dh)) (ch.trans dh.symm))
      have hc' := Finset.card_union_add_card_inter (E.filter (fun e => e.1 = a.1))
        (E.filter (fun e => e.2 = b.1))
      rw [hout,hinc] at hc'
      have hp : 0 < (E.filter (fun e => e.1 = a.1) ∩ E.filter (fun e => e.2 = b.1)).card :=
        Finset.card_pos.mpr ⟨(b.2,b.1), Finset.mem_inter.mpr
          ⟨Finset.mem_filter.mpr ⟨hsym b (hs bs),bh⟩,Finset.mem_filter.mpr ⟨hsym b (hs bs),rfl⟩⟩⟩
      have := Finset.card_le_card hsub
      omega
    by_cases h : 1 < (into W).card
    · exact many V W sv sw (fun d hd b hb' c hc db dc bc =>
        hn ⟨d,hd,b,hb',c,hc,db,dc,bc⟩) (by omega) h
    · exact many W V sw sv (fun d hd c hc b hb' dc db cb =>
        hn ⟨d,hd,b,hb',c,hc,db,dc,(hg _ _).mpr
          ⟨((hg _ _).mp cb).2.symm,((hg _ _).mp cb).1.symm⟩⟩) (by omega) (by omega)
  have orientVotes {W : Type u} [Fintype W] [DecidableEq W] (H : SimpleGraph W)
      (k : ℕ) (pick : H.Separation → Prop)
      (total : ∀ s, s.order < k → pick s ∨ pick s.flip)
      (meet : ∀ a b c : H.Separation, a.order < k → b.order < k → c.order < k →
        pick a → pick b → pick c → 3 * k ≤ (a.B ∩ b.B ∩ c.B).card) :
      ∃ X : Finset W, ∀ s : H.Separation, s.order < k → pick s →
        ((s.A \ s.B) ∩ X).card < ((s.B \ s.A) ∩ X).card := by
    have flipOrder (s : H.Separation) : s.flip.order = s.order := by
      change (s.B ∩ s.A).card = (s.A ∩ s.B).card
      rw [Finset.inter_comm]
    let τ : H.Tangle k := {
      orientations := {s | s.order < k ∧ pick s}
      lowOrder := fun _ hs => hs.1
      orients := by
        intro s hs
        change s.order < k ∧ pick s ↔ ¬ (s.flip.order < k ∧ pick s.flip)
        rw [flipOrder]
        constructor
        · intro h h'
          have hm := meet s s.flip s hs (by rwa [flipOrder]) hs h.2 h'.2 h.2
          have hsub : s.B ∩ s.flip.B ∩ s.B ⊆ s.separator := by
            change s.B ∩ s.A ∩ s.B ⊆ s.A ∩ s.B
            rw [Finset.inter_comm s.B s.A]
            exact Finset.inter_subset_left
          have hc : 3 * k ≤ s.order := hm.trans (Finset.card_le_card hsub)
          omega
        · exact fun hn => ⟨hs,(total s hs).resolve_right (fun h => hn ⟨hs,h⟩)⟩
      avoids := by
        intro s h hcover
        change ∀ i, (s i).order < k ∧ pick (s i) at h
        have ha := (h 0).1
        have hb := (h 1).1
        have hc := (h 2).1
        have hm := meet _ _ _ ha hb hc (h 0).2 (h 1).2 (h 2).2
        have hsub : (s 0).B ∩ (s 1).B ∩ (s 2).B ⊆
            (s 0).separator ∪ (s 1).separator ∪ (s 2).separator := by
          intro v hv
          obtain ⟨i,hi⟩ := hcover.1 v
          obtain ⟨hv01,hv2⟩ := Finset.mem_inter.mp hv
          obtain ⟨hv0,hv1⟩ := Finset.mem_inter.mp hv01
          simp only [Finset.mem_union,Separation.separator,Finset.mem_inter,hv0,hv1,hv2,and_true]
          have cases3 : i = 0 ∨ i = 1 ∨ i = 2 := by omega
          rcases cases3 with rfl | rfl | rfl
          · exact Or.inl (Or.inl hi)
          · exact Or.inl (Or.inr hi)
          · exact Or.inr hi
        have hu := (hm.trans (Finset.card_le_card hsub)).trans (Finset.card_union_le _ _)
        have hu' := Finset.card_union_le (s 0).separator (s 1).separator
        unfold Separation.order at ha hb hc
        omega
    }
    obtain ⟨X,hX⟩ := hall W H k τ
    exact ⟨X,fun s hs hp => votes hX (s := s) ⟨hs,hp⟩⟩
  have arcVotes {W : Type u} [Fintype W] [DecidableEq W] (H : SimpleGraph W)
      (k : ℕ) {I : Type} [DecidableEq I] (E : Finset (I × I))
      (hout : ∀ i : I, (E.filter (fun arc => arc.1 = i)).card = 5)
      (hinc : ∀ i : I, (E.filter (fun arc => arc.2 = i)).card = 5)
      (hsym : ∀ arc ∈ E, (arc.2, arc.1) ∈ E)
      (hne : ∀ arc ∈ E, arc.1 ≠ arc.2)
      (arcs : H.Separation → Finset (I × I))
      (sub : ∀ s, arcs s ⊆ E)
      (many : ∀ s : H.Separation, s.order < k → 10 ≤ (arcs s).card + (arcs s.flip).card)
      (cross : ∀ s : H.Separation, s.order < k → ∀ a ∈ arcs s, ∀ b ∈ arcs s.flip,
        a.1 = b.2 ∨ a.2 = b.1)
      (pos : I → Finset W)
      (contains : ∀ s, ∀ arc ∈ arcs s, pos arc.1 \ pos arc.2 ⊆ s.B)
      (covers : ∀ i, ∀ v ∈ pos i, ∃ j, (i,j) ∈ E ∧ v ∉ pos j)
      (pattern : ∀ i j l : I, ∃ S : Finset W, 3 * k ≤ S.card ∧
        ∀ r : I, (r = i ∨ r = j ∨ r = l → S ⊆ pos r) ∧
          (r ≠ i → r ≠ j → r ≠ l → ∀ v ∈ S, v ∉ pos r))
      (pair : ∀ s : H.Separation, s.order < k → 10 ≤ (arcs s).card →
        ∀ i j, 3 * k ≤ (pos i ∩ pos j ∩ s.B).card) :
      ∃ X : Finset W, ∀ s : H.Separation, s.order < k →
        (∃ i, E.filter (fun arc => arc.1 = i) ⊆ arcs s) →
        ((s.A \ s.B) ∩ X).card < ((s.B \ s.A) ∩ X).card := by
    let star := fun s : H.Separation => ∃ i, E.filter (fun arc => arc.1 = i) ⊆ arcs s
    let pick := fun s : H.Separation => star s ∨ 10 ≤ (arcs s).card
    have total (s : H.Separation) (hs : s.order < k) : pick s ∨ pick s.flip := by
      have hm := many s hs
      by_cases h : 10 ≤ (arcs s).card
      · exact Or.inl (Or.inr h)
      by_cases h' : 10 ≤ (arcs s.flip).card
      · exact Or.inr (Or.inr h')
      obtain ⟨hle,he,_⟩ := arcBound E hout hinc hsym _ _ (sub s) (sub s.flip)
        (Finset.card_pos.mp (by omega)) (Finset.card_pos.mp (by omega)) (cross s hs)
      obtain ⟨i,hi⟩ := he (by omega)
      exact hi.elim (fun hu => Or.inl (Or.inl ⟨i,hu⟩)) (fun hu => Or.inr (Or.inl ⟨i,hu⟩))
    let big := fun S : Finset (I × I) => S ⊆ E ∧ 10 ≤ S.card ∧
      ∀ i, ¬ E.filter (fun arc => arc.1 = i) ⊆ S
    let full := fun s : H.Separation => ∃ i, pos i ⊆ s.B
    have split (s : H.Separation) (hs : pick s) : full s ∨ big (arcs s) := by
      by_cases h : star s
      · obtain ⟨i,hi⟩ := h
        refine Or.inl ⟨i,fun v hv => ?_⟩
        obtain ⟨j,hj,hv'⟩ := covers i v hv
        exact contains s (i,j) (hi (Finset.mem_filter.mpr ⟨hj,rfl⟩))
          (Finset.mem_sdiff.mpr ⟨hv,hv'⟩)
      · exact Or.inr ⟨sub s,hs.resolve_left h,fun i hi => h ⟨i,hi⟩⟩
    let meets := fun a b c : H.Separation => 3 * k ≤ (a.B ∩ b.B ∩ c.B).card
    have via (a b c : H.Separation) (S : Finset W) (hs : 3 * k ≤ S.card)
        (ha : S ⊆ a.B) (hb : S ⊆ b.B) (hc : S ⊆ c.B) : meets a b c :=
      hs.trans (Finset.card_le_card (Finset.subset_inter (Finset.subset_inter ha hb) hc))
    have rotate (a b c : H.Separation) (h : meets b c a) : meets a b c := by
      unfold meets at *
      rw [Finset.inter_comm _ a.B, ← Finset.inter_assoc] at h
      exact h
    have twoStars (a b c : H.Separation) (ha : full a) (hb : full b)
        (hc : full c ∨ big (arcs c)) (lo : c.order < k) : meets a b c := by
      obtain ⟨i,hi⟩ := ha
      obtain ⟨j,hj⟩ := hb
      rcases hc with ⟨l,hl⟩ | hbig
      · obtain ⟨S,hs,hp⟩ := pattern i j l
        exact via a b c S hs (((hp i).1 (Or.inl rfl)).trans hi)
          (((hp j).1 (Or.inr (Or.inl rfl))).trans hj)
          (((hp l).1 (Or.inr (Or.inr rfl))).trans hl)
      · exact via a b c _ (pair c lo hbig.2.1 i j)
          ((Finset.inter_subset_left.trans Finset.inter_subset_left).trans hi)
          ((Finset.inter_subset_left.trans Finset.inter_subset_right).trans hj)
          Finset.inter_subset_right
    let good := fun a b : I × I => a.1 ≠ b.2 ∧ a.2 ≠ b.1
    have oneStar (a b c : H.Separation) (ha : full a) (hb : big (arcs b))
        (hc : big (arcs c)) : meets a b c := by
      obtain ⟨i,hi⟩ := ha
      let rest := fun S : Finset (I × I) => S.filter (fun d => d.2 ≠ i)
      have count (S : Finset (I × I)) (hs : big S) : 5 ≤ (rest S).card := by
        have hsub : S ⊆ rest S ∪ E.filter (fun d => d.2 = i) := by
          intro d hd
          by_cases h : d.2 = i
          · exact Finset.mem_union_right _ (Finset.mem_filter.mpr ⟨hs.1 hd,h⟩)
          · exact Finset.mem_union_left _ (Finset.mem_filter.mpr ⟨hd,h⟩)
        have h := (hs.2.1.trans (Finset.card_le_card hsub)).trans (Finset.card_union_le _ _)
        rw [hinc] at h
        omega
      have hb' := count _ hb
      have hc' := count _ hc
      have compat : ∃ d ∈ rest (arcs b), ∃ e ∈ rest (arcs c), good d e := by
        by_contra hn
        have conflict : ∀ d ∈ rest (arcs b), ∀ e ∈ rest (arcs c),
            d.1 = e.2 ∨ d.2 = e.1 := by
          intro d hd e he
          by_contra! h
          exact hn ⟨d,hd,e,he,h⟩
        obtain ⟨hle,he,_⟩ := arcBound E hout hinc hsym _ _
          ((Finset.filter_subset _ _).trans hb.1) ((Finset.filter_subset _ _).trans hc.1)
          (Finset.card_pos.mp (by exact lt_of_lt_of_le (by decide : 0 < 5) hb'))
          (Finset.card_pos.mp (by exact lt_of_lt_of_le (by decide : 0 < 5) hc')) conflict
        obtain ⟨j,hj⟩ := he (Nat.le_antisymm hle (Nat.add_le_add hb' hc'))
        exact hj.elim (fun h => hb.2.2 j (h.trans (Finset.filter_subset _ _)))
          (fun h => hc.2.2 j (h.trans (Finset.filter_subset _ _)))
      obtain ⟨d,hd,e,he,hde⟩ := compat
      obtain ⟨hd,di⟩ := Finset.mem_filter.mp hd
      obtain ⟨he,ei⟩ := Finset.mem_filter.mp he
      obtain ⟨S,hs,hp⟩ := pattern i d.1 e.1
      refine via a b c S hs (((hp i).1 (Or.inl rfl)).trans hi) ?_ ?_
      · intro v hv
        exact contains b d hd (Finset.mem_sdiff.mpr ⟨(hp _).1 (Or.inr (Or.inl rfl)) hv,
          (hp d.2).2 di (hne d (hb.1 hd)).symm hde.2 v hv⟩)
      · intro v hv
        exact contains c e he (Finset.mem_sdiff.mpr ⟨(hp _).1 (Or.inr (Or.inr rfl)) hv,
          (hp e.2).2 ei hde.1.symm (hne e (hc.1 he)).symm v hv⟩)
    have meet (a b c : H.Separation) (la : a.order < k) (lb : b.order < k)
        (lc : c.order < k) (pa : pick a) (pb : pick b) (pc : pick c) : meets a b c := by
      rcases split a pa with ha | ha <;> rcases split b pb with hb | hb
      · exact twoStars a b c ha hb (split c pc) lc
      · rcases split c pc with hc | hc
        · exact rotate _ _ _ (rotate _ _ _ (twoStars c a b hc ha (Or.inr hb) lb))
        · exact oneStar a b c ha hb hc
      · rcases split c pc with hc | hc
        · exact rotate _ _ _ (twoStars b c a hb hc (Or.inr ha) la)
        · exact rotate _ _ _ (oneStar b c a hb hc ha)
      · rcases split c pc with hc | hc
        · exact rotate _ _ _ (rotate _ _ _ (oneStar c a b hc ha hb))
        obtain ⟨d,hd,e,he,f,hf,de,df,ef⟩ := rainbow E hout hinc hsym hne good
          (fun _ _ => Iff.rfl) big (fun _ => Iff.rfl) _ _ _ ha hb hc
        obtain ⟨S,hs,hp⟩ := pattern d.1 e.1 f.1
        refine via a b c S hs ?_ ?_ ?_
        · intro v hv
          exact contains a d hd (Finset.mem_sdiff.mpr ⟨(hp _).1 (Or.inl rfl) hv,
            (hp d.2).2 (hne d (ha.1 hd)).symm de.2 df.2 v hv⟩)
        · intro v hv
          exact contains b e he (Finset.mem_sdiff.mpr ⟨(hp _).1 (Or.inr (Or.inl rfl)) hv,
            (hp e.2).2 de.1.symm (hne e (hb.1 he)).symm ef.2 v hv⟩)
        · intro v hv
          exact contains c f hf (Finset.mem_sdiff.mpr ⟨(hp _).1 (Or.inr (Or.inr rfl)) hv,
            (hp f.2).2 df.1.symm ef.1.symm (hne f (hc.1 hf)).symm v hv⟩)
    obtain ⟨X,hX⟩ := orientVotes H k pick total meet
    exact ⟨X,fun s hs hp => hX s hs (Or.inl hp)⟩
  have signedVotes {W : Type u} [Fintype W] [DecidableEq W] (H : SimpleGraph W)
      (k : ℕ) {I C : Type} [DecidableEq I] [DecidableEq C] (E : Finset (I × I))
      (hout : ∀ i : I, (E.filter (fun arc => arc.1 = i)).card = 5)
      (hinc : ∀ i : I, (E.filter (fun arc => arc.2 = i)).card = 5)
      (hsym : ∀ arc ∈ E, (arc.2, arc.1) ∈ E)
      (hne : ∀ arc ∈ E, arc.1 ≠ arc.2)
      (arcs : H.Separation → Finset (I × I))
      (sub : ∀ s, arcs s ⊆ E)
      (cross : ∀ s : H.Separation, s.order < k → ∀ a ∈ arcs s, ∀ b ∈ arcs s.flip,
        a.1 = b.2 ∨ a.2 = b.1)
      (pos : I → Finset W)
      (contains : ∀ s, ∀ arc ∈ arcs s, pos arc.1 \ pos arc.2 ⊆ s.B)
      (covers : ∀ i, ∀ v ∈ pos i, ∃ j, (i,j) ∈ E ∧ v ∉ pos j)
      (pattern : ∀ i j l : I, ∃ S : Finset W, 3 * k ≤ S.card ∧
        ∀ r : I, (r = i ∨ r = j ∨ r = l → S ⊆ pos r) ∧
          (r ≠ i → r ≠ j → r ≠ l → ∀ v ∈ S, v ∉ pos r))
      (P N : I → Finset C) (weight M : ℕ)
      (strict : ∀ i j, i ≠ j → (P i ∩ P j).card + (N i ∪ N j).card < weight)
      (exclusive : H.Separation → Finset C)
      (bound : ∀ s, (exclusive s).card < M)
      (amount : ∀ s : H.Separation, s.order < k →
        10 * M + weight ≤ ((arcs s).card + (arcs s.flip).card) * M + (exclusive s).card)
      (reach : ∀ s : H.Separation, ∀ x ∈ exclusive s, ∀ i j, x ∉ N i → x ∉ N j →
        3 * k ≤ (pos i ∩ pos j ∩ s.B).card ∨
          ∀ l, x ∉ N l → x ∉ P l → ∃ d ∈ E, d.2 = l ∧ d ∉ arcs s) :
      ∃ X : Finset W, ∀ s : H.Separation, s.order < k →
        (∃ i, E.filter (fun arc => arc.1 = i) ⊆ arcs s) →
        ((s.A \ s.B) ∩ X).card < ((s.B \ s.A) ∩ X).card := by
    have many (s : H.Separation) (hs : s.order < k) :
        10 ≤ (arcs s).card + (arcs s.flip).card := by
      by_contra! h
      have hm := Nat.mul_le_mul_right M h
      rw [Nat.succ_mul] at hm
      have := amount s hs
      have := bound s
      omega
    apply arcVotes H k E hout hinc hsym hne arcs sub many cross pos contains covers pattern
    intro s hs hmany i j
    by_contra! hsmall
    have ends (d : I × I) (hd : d ∈ arcs s) : d.2 = i ∨ d.2 = j := by
      by_contra! hne'
      obtain ⟨S,hS,hp⟩ := pattern i j d.1
      have hsub : S ⊆ pos i ∩ pos j ∩ s.B := by
        refine Finset.subset_inter (Finset.subset_inter ((hp i).1 (Or.inl rfl))
          ((hp j).1 (Or.inr (Or.inl rfl)))) ?_
        intro v hv
        exact contains s d hd (Finset.mem_sdiff.mpr
          ⟨(hp d.1).1 (Or.inr (Or.inr rfl)) hv,
            (hp d.2).2 hne'.1 hne'.2 (hne d (sub s hd)).symm v hv⟩)
      exact (Nat.not_lt_of_ge (hS.trans (Finset.card_le_card hsub))) hsmall
    let inc := fun r : I => E.filter (fun d => d.2 = r)
    have hsub : arcs s ⊆ inc i ∪ inc j := by
      intro d hd
      rcases ends d hd with h | h
      · exact Finset.mem_union_left _ (Finset.mem_filter.mpr ⟨sub s hd,h⟩)
      · exact Finset.mem_union_right _ (Finset.mem_filter.mpr ⟨sub s hd,h⟩)
    have hi : (inc i).card = 5 := hinc i
    have hj : (inc j).card = 5 := hinc j
    have hu := Finset.card_union_le (inc i) (inc j)
    have heq : arcs s = inc i ∪ inc j :=
      Finset.eq_of_subset_of_card_le hsub (by omega)
    have hij : i ≠ j := by
      rintro rfl
      rw [heq,Finset.union_idempotent,hi] at hmany
      omega
    have ht : (arcs s).card + (arcs s.flip).card = 10 := by
      by_cases hn : (arcs s.flip).Nonempty
      · exact Nat.le_antisymm (arcBound E hout hinc hsym _ _ (sub s) (sub s.flip)
          (Finset.card_pos.mp (by omega)) hn (cross s hs)).1 (many s hs)
      · have hz := Finset.not_nonempty_iff_eq_empty.mp hn
        rw [hz,Finset.card_empty,Nat.add_zero,heq]
        rw [heq] at hmany
        omega
    have hw := amount s hs
    rw [ht] at hw
    have hcover : exclusive s ⊆ (P i ∩ P j) ∪ (N i ∪ N j) := by
      intro x hx
      by_cases h : x ∈ N i ∪ N j
      · exact Finset.mem_union_right _ h
      have ni : x ∉ N i := fun hn => h (Finset.mem_union_left _ hn)
      have nj : x ∉ N j := fun hn => h (Finset.mem_union_right _ hn)
      have hr := (reach s x hx i j ni nj).resolve_left (Nat.not_le_of_lt hsmall)
      have claim (l : I) (hl : inc l ⊆ arcs s) (hn : x ∉ N l) : x ∈ P l := by
        by_contra hp
        obtain ⟨d,hd,dl,hm⟩ := hr l hn hp
        exact hm (hl (Finset.mem_filter.mpr ⟨hd,dl⟩))
      apply Finset.mem_union_left
      exact Finset.mem_inter.mpr ⟨claim i (by rw [heq]; exact Finset.subset_union_left) ni,
        claim j (by rw [heq]; exact Finset.subset_union_right) nj⟩
    have hc := (Finset.card_le_card hcover).trans (Finset.card_union_le _ _)
    have hp := strict i j hij
    omega
  have labelVotes {W : Type u} [Fintype W] [DecidableEq W]
      {I C : Type} [DecidableEq I] [DecidableEq C] [Fintype C]
      (E : Finset (I × I))
      (hout : ∀ i : I, (E.filter (fun arc => arc.1 = i)).card = 5)
      (hinc : ∀ i : I, (E.filter (fun arc => arc.2 = i)).card = 5)
      (hsym : ∀ arc ∈ E, (arc.2, arc.1) ∈ E)
      (hne : ∀ arc ∈ E, arc.1 ≠ arc.2)
      (P N : I → Finset C) (weight M k : ℕ)
      (strict : ∀ i j, i ≠ j → (P i ∩ P j).card + (N i ∪ N j).card < weight)
      (hm : Fintype.card C < M)
      (plus minus : I → Finset W)
      (dis : ∀ i v, v ∈ plus i → v ∉ minus i)
      (ordinary : C → W) (copy : (I × I) × Fin M → W)
      (op : ∀ i x, ordinary x ∈ plus i ↔ x ∈ P i)
      (on : ∀ i x, ordinary x ∈ minus i ↔ x ∈ N i)
      (ap : ∀ d ∈ E, ∀ t : Fin M, ∀ i, copy (d,t) ∈ plus i ↔ d.1 = i)
      (an : ∀ d ∈ E, ∀ t : Fin M, ∀ i, copy (d,t) ∈ minus i ↔ d.2 = i)
      (free : ∀ x i, x ∉ P i → x ∉ N i → ∃ d ∈ E, d.2 = i ∧ x ∉ N d.1)
      (conn : Finset W)
      (allConn : ∀ v ∈ conn, (∃ x, ordinary x = v) ∨
        ∃ d ∈ E, ∃ t : Fin M, copy (d,t) = v)
      (size : k + (10 * M + weight) ≤ conn.card + 1)
      (low : ∀ i, (Finset.univ \ (plus i ∪ minus i)).card < k)
      (pos : I → Finset W)
      (hp : ∀ i, pos i ⊆ plus i)
      (hn : ∀ i j v, v ∈ pos i → v ∉ pos j → v ∈ minus j)
      (covers : ∀ i, ∀ v ∈ pos i, ∃ j, (i,j) ∈ E ∧ v ∉ pos j)
      (pattern : ∀ i j l : I, ∃ S : Finset W, 3 * k ≤ S.card ∧
        ∀ r : I, (r = i ∨ r = j ∨ r = l → S ⊆ pos r) ∧
          (r ≠ i → r ≠ j → r ≠ l → ∀ v ∈ S, v ∉ pos r))
      (extendsPair : ∀ x i j, x ∉ N i → x ∉ N j →
        ∃ S : Finset W, 3 * k ≤ S.card ∧ S ⊆ pos i ∩ pos j ∧
          ∀ v ∈ S, ∀ r, (x ∈ P r → v ∉ minus r) ∧ (x ∈ N r → v ∉ plus r)) :
      ∃ X : Finset W, ∀ i, (minus i ∩ X).card < (plus i ∩ X).card := by
    let ok := fun v w : W => ∀ i, (v ∈ plus i → w ∉ minus i) ∧
      (v ∈ minus i → w ∉ plus i)
    have symm (v w : W) (h : ok v w) : ok w v :=
      fun i => ⟨fun hw hv => (h i).2 hv hw, fun hw hv => (h i).1 hv hw⟩
    let H : SimpleGraph W := SimpleGraph.fromRel ok
    have inside (s : H.Separation) (v w : W) (hv : v ∈ s.B \ s.A)
        (hw : ok v w) : w ∈ s.B := by
      by_cases h : v = w
      · exact h ▸ (Finset.mem_sdiff.mp hv).1
      by_contra ho
      have ha : w ∈ s.A := by
        have : w ∈ s.A ∪ s.B := s.union_eq.symm ▸ Finset.mem_univ _
        exact (Finset.mem_union.mp this).resolve_right ho
      have adj : H.Adj v w := (SimpleGraph.fromRel_adj _ _ _).mpr ⟨h,Or.inl hw⟩
      exact s.no_edge_across adj.symm (Finset.mem_sdiff.mpr ⟨ha,ho⟩) hv
    let arcs := fun s : H.Separation =>
      E.filter (fun d => ∃ t : Fin M, copy (d,t) ∈ s.B \ s.A)
    let exclusive := fun s : H.Separation =>
      Finset.univ.filter (fun x => ordinary x ∉ s.separator)
    have sub (s : H.Separation) : arcs s ⊆ E := Finset.filter_subset _ _
    have cross (s : H.Separation) (_hs : s.order < k) (a : I × I) (ha : a ∈ arcs s)
        (b : I × I) (hb : b ∈ arcs s.flip) : a.1 = b.2 ∨ a.2 = b.1 := by
      obtain ⟨ae,t,ht⟩ := Finset.mem_filter.mp ha
      obtain ⟨be,r,hr⟩ := Finset.mem_filter.mp hb
      by_contra! h
      apply (Finset.mem_sdiff.mp hr).2
      apply inside s _ _ ht
      intro i
      rw [ap a ae,an a ae,ap b be,an b be]
      exact ⟨fun h1 h2 => h.1 (h1.trans h2.symm),fun h1 h2 => h.2 (h1.trans h2.symm)⟩
    have contains (s : H.Separation) (d : I × I) (hd : d ∈ arcs s) :
        pos d.1 \ pos d.2 ⊆ s.B := by
      obtain ⟨he,t,ht⟩ := Finset.mem_filter.mp hd
      intro v hv
      obtain ⟨hv,hnv⟩ := Finset.mem_sdiff.mp hv
      apply inside s _ _ ht
      intro i
      rw [ap d he,an d he]
      constructor
      · rintro rfl
        exact dis _ _ (hp _ hv)
      · rintro rfl hv'
        exact dis _ _ hv' (hn _ _ v hv hnv)
    have amount (s : H.Separation) (hs : s.order < k) :
        10 * M + weight ≤ ((arcs s).card + (arcs s.flip).card) * M + (exclusive s).card := by
      let D := (arcs s ∪ arcs s.flip) ×ˢ (Finset.univ : Finset (Fin M))
      have hsub : conn \ s.separator ⊆ D.image copy ∪ (exclusive s).image ordinary := by
        intro v hv
        obtain ⟨hc,hv⟩ := Finset.mem_sdiff.mp hv
        rcases allConn v hc with ⟨x,rfl⟩ | ⟨d,hd,t,rfl⟩
        · exact Finset.mem_union_right _ (Finset.mem_image.mpr
            ⟨x,Finset.mem_filter.mpr ⟨Finset.mem_univ _,hv⟩,rfl⟩)
        · apply Finset.mem_union_left
          refine Finset.mem_image.mpr ⟨(d,t),Finset.mem_product.mpr
            ⟨?_,Finset.mem_univ _⟩,rfl⟩
          have hu : copy (d,t) ∈ s.A ∪ s.B := by rw [s.union_eq]; exact Finset.mem_univ _
          rcases Finset.mem_union.mp hu with h | h
          · exact Finset.mem_union_right _ (Finset.mem_filter.mpr ⟨hd,t,
              Finset.mem_sdiff.mpr ⟨h,fun h' => hv (Finset.mem_inter.mpr ⟨h,h'⟩)⟩⟩)
          · exact Finset.mem_union_left _ (Finset.mem_filter.mpr ⟨hd,t,
              Finset.mem_sdiff.mpr ⟨h,fun h' => hv (Finset.mem_inter.mpr ⟨h',h⟩)⟩⟩)
      have hD : D.card ≤ ((arcs s).card + (arcs s.flip).card) * M := by
        unfold D
        rw [Finset.card_product,Finset.card_univ,Fintype.card_fin]
        exact Nat.mul_le_mul_right _ (Finset.card_union_le _ _)
      have hu := ((Finset.card_le_card hsub).trans (Finset.card_union_le _ _)).trans
        (Nat.add_le_add (Finset.card_image_le.trans hD) Finset.card_image_le)
      have hc := Finset.card_sdiff_add_card_inter conn s.separator
      have hb : (conn ∩ s.separator).card < k :=
        lt_of_le_of_lt (Finset.card_le_card Finset.inter_subset_right) hs
      omega
    have reach (s : H.Separation) (x : C) (hx : x ∈ exclusive s) (i j : I)
        (hi : x ∉ N i) (hj : x ∉ N j) :
        3 * k ≤ (pos i ∩ pos j ∩ s.B).card ∨
          ∀ l, x ∉ N l → x ∉ P l → ∃ d ∈ E, d.2 = l ∧ d ∉ arcs s := by
      have he := (Finset.mem_filter.mp hx).2
      have hu : ordinary x ∈ s.A ∪ s.B := by rw [s.union_eq]; exact Finset.mem_univ _
      rcases Finset.mem_union.mp hu with h | h
      · right
        intro l hl hn'
        obtain ⟨d,hd,dl,hnd⟩ := free x l hn' hl
        refine ⟨d,hd,dl,?_⟩
        intro hd'
        obtain ⟨_,t,ht⟩ := Finset.mem_filter.mp hd'
        apply he
        refine Finset.mem_inter.mpr ⟨h,inside s _ _ ht ?_⟩
        intro r
        rw [ap d hd,an d hd,on,op]
        exact ⟨fun hr => hr ▸ hnd,fun hr => (dl.symm.trans hr) ▸ hn'⟩
      · left
        obtain ⟨S,hs,hsub,hgood⟩ := extendsPair x i j hi hj
        apply hs.trans
        apply Finset.card_le_card
        refine Finset.subset_inter hsub ?_
        intro v hv
        apply inside s (ordinary x) v (Finset.mem_sdiff.mpr
          ⟨h,fun h' => he (Finset.mem_inter.mpr ⟨h',h⟩)⟩)
        intro r
        rw [op,on]
        exact hgood v hv r
    have bound (s : H.Separation) : (exclusive s).card < M :=
      lt_of_le_of_lt (Finset.card_le_univ _) hm
    obtain ⟨X,hX⟩ := signedVotes H k E hout hinc hsym hne arcs sub cross pos contains
      covers pattern P N weight M strict exclusive bound amount reach
    refine ⟨X,fun i => ?_⟩
    let cut : H.Separation := {
      A := Finset.univ \ plus i
      B := Finset.univ \ minus i
      union_eq := by
        ext v
        simp only [Finset.mem_union,Finset.mem_sdiff,Finset.mem_univ,true_and,iff_true]
        exact or_iff_not_imp_left.mpr (fun h => dis i v (not_not.mp h))
      no_edge_across := by
        intro v w hadj hv hw
        have hok : ok v w := by
          rcases ((SimpleGraph.fromRel_adj _ _ _).mp hadj).2 with h | h
          · exact h
          · exact symm _ _ h
        simp only [Finset.mem_sdiff,Finset.mem_univ,true_and,not_not] at hv hw
        exact (hok i).2 hv.2 hw.2
    }
    have left : cut.A \ cut.B = minus i := by
      ext v
      change v ∈ (Finset.univ \ plus i) \ (Finset.univ \ minus i) ↔ _
      simp only [Finset.mem_sdiff,Finset.mem_univ,true_and,not_not]
      exact ⟨And.right,fun h => ⟨fun hv => dis i v hv h,h⟩⟩
    have right : cut.B \ cut.A = plus i := by
      ext v
      change v ∈ (Finset.univ \ minus i) \ (Finset.univ \ plus i) ↔ _
      simp only [Finset.mem_sdiff,Finset.mem_univ,true_and,not_not]
      exact ⟨And.right,fun h => ⟨dis i v h,h⟩⟩
    have hc : cut.order < k := by
      have heq : cut.separator = Finset.univ \ (plus i ∪ minus i) := by
        ext v
        simp [Separation.separator,cut,not_or]
      rw [Separation.order,heq]
      exact low i
    have hstar : E.filter (fun d => d.1 = i) ⊆ arcs cut := by
      intro d hd
      obtain ⟨hd,di⟩ := Finset.mem_filter.mp hd
      refine Finset.mem_filter.mpr ⟨hd,⟨0,by omega⟩,?_⟩
      rw [right,ap d hd]
      exact di
    have h := hX cut hc ⟨i,hstar⟩
    rwa [left,right] at h
  have groupVotes {I C : Type} [Fintype I] [DecidableEq I] [Fintype C] [DecidableEq C]
      (block : I → Finset I) (six : ∀ i, (block i).card = 6)
      (self : ∀ i, i ∈ block i) (same : ∀ i j, j ∈ block i → block j = block i)
      (P N : I → Finset C) (weight : ℕ)
      (disjoint : ∀ i x, x ∈ P i → x ∉ N i)
      (row : ∀ i, (P i).card + (N i).card = weight)
      (strict : ∀ i j, i ≠ j → (P i ∩ P j).card + (N i ∪ N j).card < weight)
      (one : ∀ i x, ((block i).filter (fun j => x ∈ P j)).card ≤ 1)
      (neutral : ∀ i x, x ∉ P i → x ∉ N i → ∃ j ∈ block i, j ≠ i ∧ x ∉ N j) :
      ∃ Y : Finset C, ∀ i, ∃ j ∈ block i, (N j ∩ Y).card < (P j ∩ Y).card := by
    by_cases hI : Nonempty I
    swap
    · exact ⟨∅,fun i => (hI ⟨i⟩).elim⟩
    let E := (Finset.univ : Finset (I × I)).filter
      (fun d => d.2 ∈ block d.1 ∧ d.1 ≠ d.2)
    have edge (d : I × I) : d ∈ E ↔ d.2 ∈ block d.1 ∧ d.1 ≠ d.2 := by simp [E]
    have sym (i j : I) (h : j ∈ block i) : i ∈ block j := by
      rw [same _ _ h]
      exact self i
    have hsym (d : I × I) (h : d ∈ E) : (d.2,d.1) ∈ E :=
      (edge _).mpr ⟨sym _ _ ((edge d).mp h).1,((edge d).mp h).2.symm⟩
    have hne (d : I × I) (h : d ∈ E) : d.1 ≠ d.2 := ((edge d).mp h).2
    have hout (i : I) : (E.filter (fun d => d.1 = i)).card = 5 := by
      have he : E.filter (fun d => d.1 = i) =
          ((block i).erase i).image (fun j => (i,j)) := by
        ext ⟨r,t⟩
        simp only [Finset.mem_filter,edge,Finset.mem_image,Finset.mem_erase,Prod.mk.injEq]
        constructor
        · rintro ⟨⟨h,hn⟩,rfl⟩
          exact ⟨t,⟨hn.symm,h⟩,rfl,rfl⟩
        · rintro ⟨j,⟨hn,h⟩,rfl,rfl⟩
          exact ⟨⟨h,hn.symm⟩,rfl⟩
      rw [he,Finset.card_image_of_injective _ (fun _ _ h => congrArg Prod.snd h),
        Finset.card_erase_of_mem (self i),six]
    have hinc (i : I) : (E.filter (fun d => d.2 = i)).card = 5 := by
      have he : E.filter (fun d => d.2 = i) =
          (E.filter (fun d => d.1 = i)).image Prod.swap := by
        ext ⟨r,t⟩
        constructor
        · intro h
          obtain ⟨hd,hi⟩ := Finset.mem_filter.mp h
          exact Finset.mem_image.mpr ⟨(t,r),Finset.mem_filter.mpr ⟨hsym _ hd,hi⟩,rfl⟩
        · intro h
          obtain ⟨⟨a,b⟩,hd,he⟩ := Finset.mem_image.mp h
          rw [← he]
          exact Finset.mem_filter.mpr ⟨hsym _ (Finset.mem_filter.mp hd).1,
            (Finset.mem_filter.mp hd).2⟩
      rw [he,Finset.card_image_of_injective _ Prod.swap_injective,hout]
    let M := Fintype.card C + 1
    let copies : Finset (Fin M) := Finset.univ
    let k := Fintype.card C + E.card * M - (10 * M + weight) + 1
    let W := ULift.{u} (C ⊕ (((I × I) × Fin M) ⊕ (Finset I × Fin (3 * k))))
    let ordinary : C → W := fun x => ⟨Sum.inl x⟩
    let copy : (I × I) × Fin M → W := fun d => ⟨Sum.inr (Sum.inl d)⟩
    let twin : Finset I → Fin (3 * k) → W := fun S t => ⟨Sum.inr (Sum.inr (S,t))⟩
    have injO : Function.Injective ordinary := by
      intro x y h
      exact Sum.inl.inj (congrArg ULift.down h)
    have injA : Function.Injective copy := by
      intro x y h
      exact Sum.inl.inj (Sum.inr.inj (congrArg ULift.down h))
    have injT (S : Finset I) : Function.Injective (twin S) := by
      intro x y h
      exact congrArg Prod.snd (Sum.inr.inj (Sum.inr.inj (congrArg ULift.down h)))
    let valid := fun S : Finset I => ∀ i, (block i ∩ S).card ≤ 3
    let label := fun S : Finset I => if valid S then S else ∅
    let plus := fun i : I => (Finset.univ : Finset W).filter fun v =>
      match v.down with
      | .inl x => x ∈ P i
      | .inr (.inl (d,_)) => d ∈ E ∧ d.1 = i
      | .inr (.inr (S,_)) => i ∈ label S
    let minus := fun i : I => (Finset.univ : Finset W).filter fun v =>
      match v.down with
      | .inl x => x ∈ N i
      | .inr (.inl (d,_)) => d ∉ E ∨ d.2 = i
      | .inr (.inr (S,_)) => i ∉ label S
    let pos := fun i : I => (Finset.univ : Finset W).filter fun v =>
      match v.down with
      | .inr (.inr (S,_)) => i ∈ label S
      | _ => False
    have op (i : I) (x : C) : ordinary x ∈ plus i ↔ x ∈ P i := by simp [ordinary,plus]
    have on (i : I) (x : C) : ordinary x ∈ minus i ↔ x ∈ N i := by simp [ordinary,minus]
    have ap (d : I × I) (hd : d ∈ E) (t : Fin M) (i : I) :
        copy (d,t) ∈ plus i ↔ d.1 = i := by simp [copy,plus,hd]
    have an (d : I × I) (hd : d ∈ E) (t : Fin M) (i : I) :
        copy (d,t) ∈ minus i ↔ d.2 = i := by simp [copy,minus,hd]
    have dis (i : I) (v : W) : v ∈ plus i → v ∉ minus i := by
      rcases v with ⟨x | ⟨d,t⟩ | ⟨S,t⟩⟩
      · simpa [plus,minus] using disjoint i x
      · simp only [plus,minus,Finset.mem_filter,Finset.mem_univ,true_and]
        rintro ⟨hd,hi⟩ (h | h)
        · exact h hd
        · exact hne d hd (hi.trans h.symm)
      · simp [plus,minus]
    have free (x : C) (i : I) (hp : x ∉ P i) (hn : x ∉ N i) :
        ∃ d ∈ E, d.2 = i ∧ x ∉ N d.1 := by
      obtain ⟨j,hj,hne',hx⟩ := neutral i x hp hn
      exact ⟨(j,i),(edge _).mpr ⟨sym _ _ hj,hne'⟩,rfl,hx⟩
    let conn := Finset.univ.image ordinary ∪ (E ×ˢ copies).image copy
    have allConn (v : W) (hv : v ∈ conn) :
        (∃ x, ordinary x = v) ∨ ∃ d ∈ E, ∃ t : Fin M, copy (d,t) = v := by
      rcases Finset.mem_union.mp hv with ho | ha
      · obtain ⟨x,_,h⟩ := Finset.mem_image.mp ho
        exact Or.inl ⟨x,h⟩
      · obtain ⟨⟨d,t⟩,hd,h⟩ := Finset.mem_image.mp ha
        exact Or.inr ⟨d,(Finset.mem_product.mp hd).1,t,h⟩
    have combine (S : Finset C) (D : Finset (I × I)) :
        (S.image ordinary ∪ (D ×ˢ copies).image copy).card = S.card + D.card * M := by
      have hdis : Disjoint (S.image ordinary) ((D ×ˢ copies).image copy) := by
        rw [Finset.disjoint_left]
        intro v hv hw
        obtain ⟨x,_,rfl⟩ := Finset.mem_image.mp hv
        obtain ⟨d,_,h⟩ := Finset.mem_image.mp hw
        have h' := congrArg ULift.down h
        cases h'
      rw [Finset.card_union_of_disjoint hdis,Finset.card_image_of_injective _ injO,
        Finset.card_image_of_injective _ injA,Finset.card_product]
      simp [copies]
    have csize : conn.card = Fintype.card C + E.card * M := by
      unfold conn
      rw [combine,Finset.card_univ]
    have cuts (i : I) :
        (Finset.univ \ (plus i ∪ minus i)).card + (10 * M + weight) ≤ conn.card := by
      let L := E.filter (fun d => d.1 = i)
      let R := E.filter (fun d => d.2 = i)
      let active := (P i ∪ N i).image ordinary ∪ ((L ∪ R) ×ˢ copies).image copy
      have hLR : Disjoint L R := by
        rw [Finset.disjoint_left]
        intro d hl hr
        obtain ⟨hd,hi⟩ := Finset.mem_filter.mp hl
        exact hne d hd (hi.trans (Finset.mem_filter.mp hr).2.symm)
      have hPN : Disjoint (P i) (N i) := Finset.disjoint_left.mpr (fun x => disjoint i x)
      have cnt : active.card = 10 * M + weight := by
        unfold active
        rw [combine,Finset.card_union_of_disjoint hPN,row,Finset.card_union_of_disjoint hLR,
          show L.card = 5 from hout _,show R.card = 5 from hinc _,Nat.add_comm]
      have activeSub : active ⊆ conn ∩ (plus i ∪ minus i) := by
        intro v hv
        rcases Finset.mem_union.mp hv with ho | ha
        · obtain ⟨x,hx,rfl⟩ := Finset.mem_image.mp ho
          refine Finset.mem_inter.mpr ⟨Finset.mem_union_left _ (Finset.mem_image.mpr
            ⟨x,Finset.mem_univ _,rfl⟩),?_⟩
          rwa [Finset.mem_union,op,on,← Finset.mem_union]
        · obtain ⟨⟨d,t⟩,hd,rfl⟩ := Finset.mem_image.mp ha
          have he : d ∈ E := (Finset.mem_union.mp (Finset.mem_product.mp hd).1).elim
            (fun h => (Finset.mem_filter.mp h).1) (fun h => (Finset.mem_filter.mp h).1)
          refine Finset.mem_inter.mpr ⟨Finset.mem_union_right _ (Finset.mem_image.mpr
            ⟨(d,t),Finset.mem_product.mpr ⟨he,Finset.mem_univ _⟩,rfl⟩),?_⟩
          rw [Finset.mem_union,ap d he,an d he]
          rcases Finset.mem_union.mp (Finset.mem_product.mp hd).1 with h | h
          · exact Or.inl (Finset.mem_filter.mp h).2
          · exact Or.inr (Finset.mem_filter.mp h).2
      have passive : Finset.univ \ (plus i ∪ minus i) ⊆ conn \ (plus i ∪ minus i) := by
        intro v hv
        refine Finset.mem_sdiff.mpr ⟨?_,(Finset.mem_sdiff.mp hv).2⟩
        rcases v with ⟨x | ⟨d,t⟩ | ⟨S,t⟩⟩
        · exact Finset.mem_union_left _ (Finset.mem_image.mpr ⟨x,Finset.mem_univ _,rfl⟩)
        · by_cases he : d ∈ E
          · exact Finset.mem_union_right _ (Finset.mem_image.mpr
              ⟨(d,t),Finset.mem_product.mpr ⟨he,Finset.mem_univ _⟩,rfl⟩)
          · simp [minus,he] at hv
        · simp [plus,minus] at hv
      have hm := Finset.card_le_card activeSub
      rw [cnt] at hm
      exact (Nat.add_le_add (Finset.card_le_card passive) hm).trans
        (Finset.card_sdiff_add_card_inter _ _).le
    have size : k + (10 * M + weight) ≤ conn.card + 1 := by
      have := cuts (Classical.choice hI)
      unfold k
      omega
    have low (i : I) : (Finset.univ \ (plus i ∪ minus i)).card < k := by
      have := cuts i
      unfold k
      omega
    have hp (i : I) : pos i ⊆ plus i := by
      rintro ⟨x | ⟨d,t⟩ | ⟨S,t⟩⟩ <;> simp [pos,plus]
    have hn (i j : I) (v : W) : v ∈ pos i → v ∉ pos j → v ∈ minus j := by
      rcases v with ⟨x | ⟨d,t⟩ | ⟨S,t⟩⟩ <;> simp [pos,minus] <;> tauto
    have vl (S : Finset I) : valid (label S) := by
      unfold label
      split
      · assumption
      · intro i
        simp
    have covers (i : I) (v : W) (hv : v ∈ pos i) :
        ∃ j, (i,j) ∈ E ∧ v ∉ pos j := by
      rcases v with ⟨x | ⟨d,t⟩ | ⟨S,t⟩⟩
      · simp [pos] at hv
      · simp [pos] at hv
      simp [pos] at hv
      have hsub : ¬ block i ⊆ label S := by
        intro h
        have hle := vl S i
        rw [Finset.inter_eq_left.mpr h,six] at hle
        omega
      obtain ⟨j,hj,hj'⟩ := Finset.not_subset.mp hsub
      have hij : i ≠ j := fun he => hj' (he ▸ hv)
      exact ⟨j,(edge _).mpr ⟨hj,hij⟩,by simpa [pos] using hj'⟩
    let twins := fun S : Finset I => Finset.univ.image (twin S)
    have ct (S : Finset I) : 3 * k ≤ (twins S).card := by
      unfold twins
      rw [Finset.card_image_of_injective _ (injT S),Finset.card_univ,Fintype.card_fin]
    have pattern (i j l : I) : ∃ S : Finset W, 3 * k ≤ S.card ∧
        ∀ r : I, (r = i ∨ r = j ∨ r = l → S ⊆ pos r) ∧
          (r ≠ i → r ≠ j → r ≠ l → ∀ v ∈ S, v ∉ pos r) := by
      let T : Finset I := {i,j,l}
      have ht : valid T := by
        intro r
        apply (Finset.card_le_card Finset.inter_subset_right).trans
        have ha := Finset.card_insert_le i ({j,l} : Finset I)
        have hb := Finset.card_insert_le j ({l} : Finset I)
        rw [Finset.card_singleton] at hb
        unfold T
        omega
      have ht' : label T = T := by unfold label; rw [if_pos ht]
      refine ⟨twins T,ct T,fun r => ⟨?_,?_⟩⟩
      · intro hr v hv
        obtain ⟨t,_,rfl⟩ := Finset.mem_image.mp hv
        simpa [pos,twin,ht',T] using hr
      · intro hi hj hl v hv
        obtain ⟨t,_,rfl⟩ := Finset.mem_image.mp hv
        simp [pos,twin,ht',T,hi,hj,hl]
    have extendsPair (x : C) (i j : I) (hi : x ∉ N i) (hj : x ∉ N j) :
        ∃ S : Finset W, 3 * k ≤ S.card ∧ S ⊆ pos i ∩ pos j ∧
          ∀ v ∈ S, ∀ r, (x ∈ P r → v ∉ minus r) ∧ (x ∈ N r → v ∉ plus r) := by
      let T := insert i (insert j (Finset.univ.filter (fun r => x ∈ P r)))
      have ht : valid T := by
        intro r
        let D := (block r).filter (fun q => x ∈ P q)
        have sub : block r ∩ T ⊆ insert i (insert j D) := by
          intro q hq
          simp [T,D] at hq ⊢
          tauto
        have ha := Finset.card_insert_le i (insert j D)
        have hb := Finset.card_insert_le j D
        have hd : D.card ≤ 1 := one r x
        exact (Finset.card_le_card sub).trans (by omega)
      have ht' : label T = T := by unfold label; rw [if_pos ht]
      refine ⟨twins T,ct T,?_,?_⟩
      · intro v hv
        obtain ⟨t,_,rfl⟩ := Finset.mem_image.mp hv
        simp [pos,twin,ht',T]
      · intro v hv r
        obtain ⟨t,_,rfl⟩ := Finset.mem_image.mp hv
        simp only [minus,plus,twin,Finset.mem_filter,Finset.mem_univ,true_and,ht',not_not]
        constructor
        · intro h
          simp [T,h]
        · intro h
          have hri : r ≠ i := fun he => hi (he ▸ h)
          have hrj : r ≠ j := fun he => hj (he ▸ h)
          have hnp : x ∉ P r := fun he => disjoint r x he h
          simp [T,hri,hrj,hnp]
    obtain ⟨X,hX⟩ := labelVotes E
      hout hinc hsym hne P N weight M k strict (Nat.lt_succ_self _) plus minus dis
      ordinary copy op on ap an free conn allConn size low pos hp hn covers pattern extendsPair
    let Y := Finset.univ.filter (fun x => ordinary x ∈ X)
    let O := Y.image ordinary
    let Z := X \ O
    have ho : O ⊆ X := by
      intro v hv
      obtain ⟨x,hx,rfl⟩ := Finset.mem_image.mp hv
      exact (Finset.mem_filter.mp hx).2
    have decomp (A : Finset W) (B : Finset C) (h : ∀ x, ordinary x ∈ A ↔ x ∈ B) :
        (A ∩ X).card = (B ∩ Y).card + (A ∩ Z).card := by
      have he : A ∩ X ∩ O = (B ∩ Y).image ordinary := by
        ext v
        constructor
        · intro hv
          obtain ⟨hav,hv⟩ := Finset.mem_inter.mp hv
          obtain ⟨x,hx,rfl⟩ := Finset.mem_image.mp hv
          exact Finset.mem_image.mpr ⟨x,Finset.mem_inter.mpr
            ⟨(h x).mp (Finset.mem_inter.mp hav).1,hx⟩,rfl⟩
        · intro hv
          obtain ⟨x,hx,rfl⟩ := Finset.mem_image.mp hv
          obtain ⟨hb,hy⟩ := Finset.mem_inter.mp hx
          have om : ordinary x ∈ O := Finset.mem_image.mpr ⟨x,hy,rfl⟩
          exact Finset.mem_inter.mpr ⟨Finset.mem_inter.mpr ⟨(h x).mpr hb,ho om⟩,om⟩
      have hd : (A ∩ X) \ O = A ∩ Z := by ext v; simp [Z,and_assoc]
      have hc := Finset.card_sdiff_add_card_inter (A ∩ X) O
      rwa [he,hd,Finset.card_image_of_injective _ injO,Nat.add_comm,eq_comm] at hc
    refine ⟨Y,fun i => ?_⟩
    by_contra! h
    have hlt (j : I) (hj : j ∈ block i) : (minus j ∩ Z).card < (plus j ∩ Z).card := by
      have hv := hX j
      rw [decomp _ _ (on j),decomp _ _ (op j)] at hv
      have := h j hj
      omega
    have cardVertices (S : Finset W) (p : W → Prop) [DecidablePred p] :
        (S.filter p).card = ∑ x ∈ S, if p x then 1 else (0 : ℕ) := by
      rw [← Finset.sum_filter]
      simp
    have cardFilter (S : Finset I) (p : I → Prop) [DecidablePred p] :
        (S.filter p).card = ∑ x ∈ S, if p x then 1 else (0 : ℕ) := by
      rw [← Finset.sum_filter]
      simp
    have count (A : I → Finset W) :
        ∑ j ∈ block i, (A j ∩ Z).card =
        ∑ v ∈ Z, ((block i).filter (fun j => v ∈ A j)).card := by
      have eq (j : I) : A j ∩ Z = Z.filter (fun v => v ∈ A j) := by
        exact Finset.ext fun v => Finset.mem_inter.trans
          (and_comm.trans Finset.mem_filter.symm)
      simp only [eq,cardFilter,cardVertices]
      rw [Finset.sum_comm]
    have hsum := Finset.sum_lt_sum_of_nonempty
      (show (block i).Nonempty from ⟨i,self i⟩) hlt
    rw [count minus,count plus] at hsum
    apply (Nat.not_le_of_lt hsum)
    apply Finset.sum_le_sum
    intro v hv
    rcases v with ⟨x | ⟨d,t⟩ | ⟨S,t⟩⟩
    · obtain ⟨hx,hnx⟩ := Finset.mem_sdiff.mp hv
      exact (hnx (Finset.mem_image.mpr ⟨x,Finset.mem_filter.mpr ⟨Finset.mem_univ _,hx⟩,rfl⟩)).elim
    · by_cases hd : d ∈ E
      · have iff' : d.1 ∈ block i ↔ d.2 ∈ block i := by
          have he := ((edge d).mp hd).1
          exact ⟨fun hh => same _ _ hh ▸ he,
            fun hh => same _ _ hh ▸ sym _ _ he⟩
        change ((block i).filter (fun j => copy (d,t) ∈ plus j)).card ≤
          ((block i).filter (fun j => copy (d,t) ∈ minus j)).card
        have single (r : I) : ((block i).filter (fun j => r = j)).card =
            if r ∈ block i then 1 else 0 := by
          rw [cardFilter]
          simp
        simp only [ap d hd,an d hd,single,iff',le_refl]
      · have empty : (block i).filter (fun j => copy (d,t) ∈ plus j) = ∅ := by
          ext j
          simp [copy,plus,hd]
        exact (Finset.card_eq_zero.mpr empty).le.trans (Nat.zero_le _)
    · have hcnt := vl S i
      have hcard : ((block i).filter (fun j => j ∈ label S)).card +
          ((block i).filter (fun j => j ∉ label S)).card = (block i).card :=
        Finset.card_filter_add_card_filter_not _
      have he : (block i).filter (fun j => j ∈ label S) = block i ∩ label S := by
        ext j; simp
      rw [he,six] at hcard
      simp only [plus,minus,Finset.mem_filter,Finset.mem_univ,true_and,he]
      omega
  have clauses {V D : Type} [Fintype V] [DecidableEq V] [Fintype D]
      (A B : D → Fin 6 → Finset V)
      (width : ∀ g j, (A g j).card + 2 * (B g j).card = 4000)
      (sep : ∀ g j, Disjoint (A g j) (B g j))
      (rare : ∀ g j l, j ≠ l → Disjoint (A g j) (A g l))
      (neg : ∀ g, (∀ j l, B g j = B g l) ∨
        ∀ j l, j ≠ l → Disjoint (B g j) (B g l))
      (unique : ∀ g j f l, A g j = A f l → Disjoint (B g j) (B f l) →
        (g,j) = (f,l)) :
      ∃ Y : Finset V, ∀ g, ¬ ∀ j, Disjoint (A g j) Y ∧ B g j ⊆ Y := by
    let I := D × Fin 6
    let C := V ⊕ (I × Finset V)
    let inj := fun v : V => (Sum.inl v : C)
    have hinj : Function.Injective inj := fun _ _ h => Sum.inl.inj h
    let priv := fun i : I => fun v : V => (Sum.inr (i,{v}) : C)
    have hpriv (i : I) : Function.Injective (priv i) := by
      intro x y h
      have he : ({x} : Finset V) = {y} := congrArg Prod.snd (Sum.inr.inj h)
      simpa using he
    let block := fun i : I => Finset.univ.image (fun j : Fin 6 => (i.1,j))
    have bm (i r : I) : r ∈ block i ↔ r.1 = i.1 := by
      rcases r with ⟨g,j⟩
      constructor
      · intro h
        obtain ⟨l,_,he⟩ := Finset.mem_image.mp h
        have hf := congrArg Prod.fst he.symm
        exact hf
      · intro h
        exact Finset.mem_image.mpr ⟨j,Finset.mem_univ _,Prod.ext h.symm rfl⟩
    have six (i : I) : (block i).card = 6 := by
      unfold block
      rw [Finset.card_image_of_injective _ (fun _ _ h => congrArg Prod.snd h),
        Finset.card_univ,Fintype.card_fin]
    have same (i r : I) (h : r ∈ block i) : block r = block i := by
      unfold block
      rw [(bm i r).mp h]
    let P := fun i : I => (A i.1 i.2).image inj ∪ (B i.1 i.2).image (priv i)
    let N := fun i : I => (B i.1 i.2).image inj
    have pm (i : I) (v : V) : inj v ∈ P i ↔ v ∈ A i.1 i.2 := by
      simp [P,inj,priv]
    have nm (i : I) (v : V) : inj v ∈ N i ↔ v ∈ B i.1 i.2 := by
      simp [N,inj]
    have dis (i : I) (x : C) (hp : x ∈ P i) (hn : x ∈ N i) : False := by
      obtain ⟨v,hv,rfl⟩ := Finset.mem_image.mp hn
      exact Finset.disjoint_left.mp (sep _ _) ((pm i v).mp hp) hv
    have row (i : I) : (P i).card + (N i).card = 4000 := by
      have hd : Disjoint ((A i.1 i.2).image inj) ((B i.1 i.2).image (priv i)) := by
        rw [Finset.disjoint_left]
        intro x ha hb
        obtain ⟨v,_,rfl⟩ := Finset.mem_image.mp ha
        obtain ⟨w,_,hw⟩ := Finset.mem_image.mp hb
        cases hw
      unfold P N
      rw [Finset.card_union_of_disjoint hd,Finset.card_image_of_injective _ hinj,
        Finset.card_image_of_injective _ hinj,Finset.card_image_of_injective _ (hpriv i)]
      have := width i.1 i.2
      omega
    have overlap (i r : I) (hne : i ≠ r) :
        P i ∩ P r ⊆ (A i.1 i.2 ∩ A r.1 r.2).image inj := by
      intro x hx
      obtain ⟨hi,hr⟩ := Finset.mem_inter.mp hx
      rcases Finset.mem_union.mp hi with h | h
      · obtain ⟨v,hv,rfl⟩ := Finset.mem_image.mp h
        exact Finset.mem_image.mpr ⟨v,Finset.mem_inter.mpr ⟨hv,(pm _ _).mp hr⟩,rfl⟩
      obtain ⟨v,_,rfl⟩ := Finset.mem_image.mp h
      rcases Finset.mem_union.mp hr with h | h
      · obtain ⟨w,_,hw⟩ := Finset.mem_image.mp h
        cases hw
      obtain ⟨w,_,hw⟩ := Finset.mem_image.mp h
      exact (hne (congrArg Prod.fst (Sum.inr.inj hw.symm))).elim
    have strict (i r : I) (hne : i ≠ r) :
        (P i ∩ P r).card + (N i ∪ N r).card < 4000 := by
      have hb : N i ∪ N r = (B i.1 i.2 ∪ B r.1 r.2).image inj := (Finset.image_union _ _).symm
      rw [hb,Finset.card_image_of_injective _ hinj]
      have hle := (Finset.card_le_card (overlap i r hne)).trans Finset.card_image_le
      have hi := width i.1 i.2
      have hr := width r.1 r.2
      have ha : A i.1 i.2 ∩ A r.1 r.2 ⊆ A i.1 i.2 := Finset.inter_subset_left
      have hc : A i.1 i.2 ∩ A r.1 r.2 ⊆ A r.1 r.2 := Finset.inter_subset_right
      have hl := Finset.card_le_card ha
      have hu := Finset.card_le_card hc
      have he := Finset.card_union_add_card_inter (B i.1 i.2) (B r.1 r.2)
      by_contra! hn
      have eq := (Finset.eq_of_subset_of_card_le ha (by omega)).symm.trans
        (Finset.eq_of_subset_of_card_le hc (by omega))
      have hd : Disjoint (B i.1 i.2) (B r.1 r.2) :=
        Finset.disjoint_iff_inter_eq_empty.mpr (Finset.card_eq_zero.mp (by omega))
      exact hne (unique _ _ _ _ eq hd)
    have one (i : I) (x : C) : ((block i).filter (fun j => x ∈ P j)).card ≤ 1 := by
      by_contra! h
      obtain ⟨j,hj,l,hl,hne⟩ := Finset.one_lt_card.mp h
      obtain ⟨hj,hx⟩ := Finset.mem_filter.mp hj
      obtain ⟨hl,hy⟩ := Finset.mem_filter.mp hl
      obtain ⟨v,hv,_⟩ := Finset.mem_image.mp (overlap j l hne (Finset.mem_inter.mpr ⟨hx,hy⟩))
      have he := ((bm i j).mp hj).trans ((bm i l).mp hl).symm
      have hd := rare j.1 j.2 l.2 (fun h => hne (Prod.ext he h))
      obtain ⟨ha,hb⟩ := Finset.mem_inter.mp hv
      rw [← he] at hb
      exact Finset.disjoint_left.mp hd ha hb
    have neutral (i : I) (x : C) (_hp : x ∉ P i) (hn : x ∉ N i) :
        ∃ j ∈ block i, j ≠ i ∧ x ∉ N j := by
      have ht : 1 < ((block i).erase i).card := by
        rw [Finset.card_erase_of_mem ((bm i i).mpr rfl),six]
        decide
      obtain ⟨j,hj,l,hl,hne⟩ := Finset.one_lt_card.mp ht
      obtain ⟨hji,hj⟩ := Finset.mem_erase.mp hj
      obtain ⟨hli,hl⟩ := Finset.mem_erase.mp hl
      by_cases hx : x ∈ N j
      swap
      · exact ⟨j,hj,hji,hx⟩
      refine ⟨l,hl,hli,fun hy => ?_⟩
      obtain ⟨v,hv,rfl⟩ := Finset.mem_image.mp hx
      have hw := (nm _ _).mp hy
      have ej := (bm _ _).mp hj
      have el := (bm _ _).mp hl
      rw [ej] at hv
      rw [el] at hw
      rcases neg i.1 with h | h
      · exact hn ((nm _ _).mpr (by rw [h i.2 j.2]; exact hv))
      · exact Finset.disjoint_left.mp (h _ _ (fun h' =>
          hne (Prod.ext (ej.trans el.symm) h'))) hv hw
    obtain ⟨X,hX⟩ := groupVotes block six (fun i => (bm i i).mpr rfl)
      same P N 4000 dis row strict one neutral
    let Y := Finset.univ.filter (fun v => inj v ∈ X)
    refine ⟨Y,fun g hall' => ?_⟩
    obtain ⟨⟨f,j⟩,hf,hj⟩ := hX (g,0)
    have he : f = g := (bm _ _).mp hf
    subst f
    obtain ⟨hd,hb⟩ := hall' j
    have subN : N (g,j) ⊆ X := by
      intro x hx
      obtain ⟨v,hv,rfl⟩ := Finset.mem_image.mp hx
      exact (Finset.mem_filter.mp (hb hv)).2
    have subP : P (g,j) ∩ X ⊆ (B g j).image (priv (g,j)) := by
      intro x hx
      obtain ⟨hp,hx⟩ := Finset.mem_inter.mp hx
      rcases Finset.mem_union.mp hp with h | h
      · obtain ⟨v,hv,rfl⟩ := Finset.mem_image.mp h
        exact (Finset.disjoint_left.mp hd hv (Finset.mem_filter.mpr ⟨Finset.mem_univ _,hx⟩)).elim
      · exact h
    rw [Finset.inter_eq_left.mpr subN] at hj
    have heq : (N (g,j)).card = (B g j).card := Finset.card_image_of_injective _ hinj
    exact (Nat.not_le_of_lt hj) (((Finset.card_le_card subP).trans Finset.card_image_le).trans heq.ge)
  have sixSets {V : Type} [DecidableEq V] (S : Finset V) (n : ℕ)
      (h : 6 * n ≤ S.card) :
      ∃ f : Fin 6 → Finset V, (∀ j, f j ⊆ S ∧ (f j).card = n) ∧
        ∀ j l, j ≠ l → Disjoint (f j) (f l) := by
    have hc : Fintype.card (Fin 6 × Fin n) ≤ Fintype.card ↥S := by simpa using h
    obtain ⟨e⟩ := Function.Embedding.nonempty_of_card_le hc
    let f := fun j : Fin 6 => fun t : Fin n => (e (j,t)).val
    have inj (j l : Fin 6) (t r : Fin n) (he : f j t = f l r) :
        (j,t) = (l,r) := e.injective (Subtype.ext he)
    refine ⟨fun j => Finset.univ.image (f j),fun j => ⟨?_,?_⟩,?_⟩
    · intro v hv
      obtain ⟨t,_,rfl⟩ := Finset.mem_image.mp hv
      exact (e (j,t)).property
    · rw [Finset.card_image_of_injective _ (fun t r he => congrArg Prod.snd (inj j j t r he)),
        Finset.card_univ,Fintype.card_fin]
    · intro j l hne
      rw [Finset.disjoint_left]
      intro v hv hw
      obtain ⟨t,_,rfl⟩ := Finset.mem_image.mp hv
      obtain ⟨r,_,he⟩ := Finset.mem_image.mp hw
      exact hne (congrArg Prod.fst (inj j l t r he.symm))
  obtain ⟨L,instL,hL⟩ : ∃ (L : Type) (_ : Fintype L), Fintype.card L = 3999 :=
    ⟨Fin 3999,inferInstance,Fintype.card_fin _⟩
  let _ : DecidableEq L := Classical.decEq _
  let Z := Fin 6 × Fin 4000
  let V := L ⊕ ((Finset L × Fin 2000) ⊕ Z)
  let core : L → V := Sum.inl
  let cell := fun S : Finset L => fun t : Fin 2000 => (Sum.inr (Sum.inl (S,t)) : V)
  let anchor : Z → V := fun z => Sum.inr (Sum.inr z)
  have ic : Function.Injective core := fun _ _ h => Sum.inl.inj h
  have ia : Function.Injective anchor := fun _ _ h => Sum.inr.inj (Sum.inr.inj h)
  have key {S T : Finset L} {t r : Fin 2000} (h : cell S t = cell T r) :
      S = T := congrArg Prod.fst (Sum.inl.inj (Sum.inr.inj h))
  have ib (S : Finset L) : Function.Injective (cell S) :=
    fun _ _ h => congrArg Prod.snd (Sum.inl.inj (Sum.inr.inj h))
  let anchors := fun j : Fin 6 => Finset.univ.image (fun t : Fin 4000 => anchor (j,t))
  have ac (j : Fin 6) : (anchors j).card = 4000 := by
    unfold anchors
    rw [Finset.card_image_of_injective _ (fun _ _ h => congrArg Prod.snd (ia h)),
      Finset.card_univ,Fintype.card_fin]
  have ad (j l : Fin 6) (hne : j ≠ l) : Disjoint (anchors j) (anchors l) := by
    rw [Finset.disjoint_left]
    intro v hv hw
    obtain ⟨t,_,rfl⟩ := Finset.mem_image.mp hv
    obtain ⟨r,_,he⟩ := Finset.mem_image.mp hw
    exact hne (congrArg Prod.fst (ia he.symm))
  let pool := fun n : ℕ => (Finset.univ : Finset V).filter fun v =>
    ∃ S : Finset L, S.card = n ∧ ∃ t, cell S t = v
  let roots := Finset.univ.image core
  have pc (n : ℕ) (x : L) : core x ∉ pool n := by
    intro h
    obtain ⟨S,_,t,he⟩ := (Finset.mem_filter.mp h).2
    cases he
  have pa (n : ℕ) (z : Z) : anchor z ∉ pool n := by
    intro h
    obtain ⟨S,_,t,he⟩ := (Finset.mem_filter.mp h).2
    cases he
  have ra (z : Z) : anchor z ∉ roots := by
    intro h
    obtain ⟨x,_,he⟩ := Finset.mem_image.mp h
    cases he
  have rp (n : ℕ) : Disjoint roots (pool n) := by
    rw [Finset.disjoint_left]
    intro v h
    obtain ⟨x,_,rfl⟩ := Finset.mem_image.mp h
    exact pc n x
  have pq : Disjoint (pool 2) (pool 4) := by
    rw [Finset.disjoint_left]
    intro v h h'
    obtain ⟨S,hs,t,rfl⟩ := (Finset.mem_filter.mp h).2
    obtain ⟨T,ht,r,he⟩ := (Finset.mem_filter.mp h').2
    rw [key he,hs] at ht
    contradiction
  have ht : Fintype.card Z ≤ Fintype.card (Fin 201 × Fin 201) := by
    simp [Z]
  obtain ⟨tag⟩ := Function.Embedding.nonempty_of_card_le ht
  let blk := fun S : Finset L => ((Finset.univ : Finset (Fin 2000)).filter
    (fun t => t.val < 2000 - S.card / 2)).image (cell S)
  have bc (S : Finset L) : (blk S).card = 2000 - S.card / 2 := by
    let n := 2000 - S.card / 2
    let f : Fin n → Fin 2000 := fun t => ⟨t.val,lt_of_lt_of_le t.isLt (Nat.sub_le _ _)⟩
    have he : (Finset.univ : Finset (Fin 2000)).filter (fun t => t.val < n) =
        Finset.univ.image f := by
      ext t
      constructor
      · intro h
        exact Finset.mem_image.mpr ⟨⟨t.val,(Finset.mem_filter.mp h).2⟩,Finset.mem_univ _,rfl⟩
      · intro h
        obtain ⟨r,_,rfl⟩ := Finset.mem_image.mp h
        exact Finset.mem_filter.mpr ⟨Finset.mem_univ _,r.isLt⟩
    unfold blk
    rw [Finset.card_image_of_injective _ (ib S),he,
      Finset.card_image_of_injective _ (show Function.Injective f from
        fun _ _ h => by
          have hh := congrArg Fin.val h
          exact Fin.ext hh),
      Finset.card_univ,Fintype.card_fin]
  let shape := fun (A B : Finset V) =>
    (A = ∅ ∧ ∃ S : Finset L, S.card = 2000 ∧ B = S.image core) ∨
    (∃ S : Finset L, (S.card = 2 ∨ S.card = 4) ∧ A = S.image core ∧ B = blk S) ∨
    (∃ z : Z, A.card = 3998 ∧ (A ∩ roots).card = (tag z).1.val ∧
      (A ∩ pool 2).card = (tag z).2.val ∧ B = {anchor z})
  have sc (A B : Finset V) (h : shape A B) :
      A.card + 2 * B.card = 4000 := by
    rcases h with ⟨rfl,S,hs,rfl⟩ | ⟨S,hs,rfl,rfl⟩ | ⟨z,ha,_,_,rfl⟩
    · rw [Finset.card_image_of_injective _ ic,hs,Finset.card_empty]
    · rw [Finset.card_image_of_injective _ ic,bc]
      omega
    · rw [ha,Finset.card_singleton]
  have collide (A B F : Finset V) (hb : shape A B) (hf : shape A F)
      (hd : Disjoint B F) : False := by
    have aux (R : Finset V) (h : shape A R) :
        A.card = 0 ∨ A.card = 2 ∨ A.card = 4 ∨ A.card = 3998 := by
      rcases h with ⟨rfl,_⟩ | ⟨S,hs,rfl,_⟩ | ⟨_,ha,_⟩
      · exact Or.inl rfl
      · rw [Finset.card_image_of_injective _ ic]
        exact hs.elim (fun h => Or.inr (Or.inl h)) (fun h => Or.inr (Or.inr (Or.inl h)))
      · exact Or.inr (Or.inr (Or.inr ha))
    have nb : B.Nonempty := by
      have := sc A B hb
      have := aux B hb
      exact Finset.card_pos.mp (by omega)
    have diff : B ≠ F := by
      rintro rfl
      obtain ⟨v,hv⟩ := nb
      exact Finset.disjoint_left.mp hd hv hv
    have hw := sc A B hb
    have hw' := sc A F hf
    rcases hb with ⟨rfl,S,hs,rfl⟩ | ⟨S,hs,rfl,rfl⟩ | ⟨z,ha,hz,hz',rfl⟩
    · have sub : S.image core ∪ F ⊆ roots := by
        have sf : F ⊆ roots := by
          rcases hf with ⟨_,T,_,rfl⟩ | ⟨T,ht,he,_⟩ | ⟨_,hc,_⟩
          · exact Finset.image_mono core (Finset.subset_univ _)
          · have he' := congrArg Finset.card he
            rw [Finset.card_empty,Finset.card_image_of_injective _ ic] at he'
            omega
          · simp at hc
        exact Finset.union_subset (Finset.image_mono core (Finset.subset_univ _)) sf
      have hr : roots.card = 3999 := by
        unfold roots
        rw [Finset.card_image_of_injective _ ic,Finset.card_univ,hL]
      have hu := Finset.card_le_card sub
      rw [Finset.card_union_of_disjoint hd,hr] at hu
      rw [Finset.card_empty] at hw hw'
      omega
    · have hc := Finset.card_image_of_injective S ic
      rcases hf with ⟨he,_⟩ | ⟨T,_,he,rfl⟩ | ⟨_,he,_⟩
      · rw [he,Finset.card_empty] at hc
        omega
      · have : S = T := Finset.image_injective ic he
        exact diff (congrArg blk this)
      · have hsmall : S.card < 3998 := hs.elim (fun h => by rw [h]; decide)
          (fun h => by rw [h]; decide)
        exact (Nat.ne_of_lt hsmall) (hc.symm.trans he)
    · rcases hf with ⟨he,_⟩ | ⟨T,ht,he,_⟩ | ⟨w,_,hw1,hw2,rfl⟩
      · rw [he,Finset.card_empty] at ha
        exact (by decide : (0 : ℕ) ≠ 3998) ha
      · rw [he,Finset.card_image_of_injective _ ic] at ha
        omega
      · have he : z = w := tag.injective (Prod.ext
          (Fin.ext (hz.symm.trans hw1)) (Fin.ext (hz'.symm.trans hw2)))
        exact diff (by rw [he])
  let G := (Fin 6 → Finset V) × (Fin 6 → Finset V)
  let special : G := (anchors,fun _ => ∅)
  let valid := fun g : G =>
    (∀ j, shape (g.1 j) (g.2 j) ∧ Disjoint (g.1 j) (g.2 j)) ∧
    (∀ j l, j ≠ l → Disjoint (g.1 j) (g.1 l)) ∧
    ((∀ j l, g.2 j = g.2 l) ∨ ∀ j l, j ≠ l → Disjoint (g.2 j) (g.2 l))
  let D := {g : G // g = special ∨ valid g}
  have finiteGroups (U : Type) [Fintype U] [DecidableEq U]
      (p : ((Fin 6 → Finset U) × (Fin 6 → Finset U)) → Prop) :
      Nonempty (Fintype {g // p g}) := by
    let _ : Fintype (Fin 6 → Finset U) := inferInstance
    exact ⟨inferInstance⟩
  let _ : Fintype D := Classical.choice (finiteGroups V (fun g => g = special ∨ valid g))
  let A := fun g : D => g.val.1
  let B := fun g : D => g.val.2
  have width (g : D) (j : Fin 6) : (A g j).card + 2 * (B g j).card = 4000 := by
    rcases g with ⟨g,rfl | hg⟩
    · simp [A,B,special,ac]
    · exact sc _ _ (hg.1 j).1
  have sep (g : D) (j : Fin 6) : Disjoint (A g j) (B g j) := by
    rcases g with ⟨g,rfl | hg⟩
    · exact disjoint_bot_right
    · exact (hg.1 j).2
  have rare (g : D) : ∀ j l, j ≠ l → Disjoint (A g j) (A g l) := by
    rcases g with ⟨g,rfl | hg⟩
    · exact ad
    · exact hg.2.1
  have neg (g : D) : (∀ j l, B g j = B g l) ∨
      ∀ j l, j ≠ l → Disjoint (B g j) (B g l) := by
    rcases g with ⟨g,rfl | hg⟩
    · exact Or.inl (fun _ _ => rfl)
    · exact hg.2.2
  have small (g : D) (j : Fin 6) (hg : valid g.val) : (A g j).card < 4000 := by
    change (g.val.1 j).card < _
    rcases (hg.1 j).1 with ⟨he,_⟩ | ⟨S,hs,he,_⟩ | ⟨z,he,_⟩
    · rw [he,Finset.card_empty]; decide
    · rw [he,Finset.card_image_of_injective _ ic]; omega
    · omega
  have unique (g : D) (j : Fin 6) (f : D) (l : Fin 6)
      (he : A g j = A f l) (hd : Disjoint (B g j) (B f l)) : (g,j) = (f,l) := by
    have spec (q : D) (r : Fin 6) (h : q.val = special) : A q r = anchors r := by
      unfold A
      rw [h]
    rcases g.property with hg | hg <;> rcases f.property with hf | hf
    · rw [spec _ _ hg,spec _ _ hf] at he
      refine Prod.ext (Subtype.ext (hg.trans hf.symm)) ?_
      by_contra hn
      obtain ⟨v,hv⟩ := Finset.card_pos.mp (show 0 < (anchors j).card by rw [ac]; decide)
      exact Finset.disjoint_left.mp (ad _ _ hn) hv (he ▸ hv)
    · have hh := small f l hf
      rw [← he,spec _ _ hg,ac] at hh
      omega
    · have hh := small g j hg
      rw [he,spec _ _ hf,ac] at hh
      omega
    · have hf' : shape (A f l) (B f l) := (hf.1 l).1
      rw [← he] at hf'
      exact (collide _ _ _ (hg.1 j).1 hf' hd).elim
  obtain ⟨Y,hY⟩ := clauses A B width sep rare neg unique
  have forbid (g : G) (hg : valid g) :
      ¬ ∀ j, Disjoint (g.1 j) Y ∧ g.2 j ⊆ Y := hY ⟨g,Or.inr hg⟩
  have picked : ∃ z, anchor z ∈ Y := by
    by_contra! hn
    apply hY ⟨special,Or.inl rfl⟩
    intro j
    refine ⟨?_,Finset.empty_subset _⟩
    change Disjoint (anchors j) Y
    rw [Finset.disjoint_left]
    intro v hv
    obtain ⟨t,_,rfl⟩ := Finset.mem_image.mp hv
    exact hn _
  let missing := (Finset.univ : Finset L).filter (fun x => core x ∉ Y)
  have misses : 2000 ≤ missing.card := by
    have hcnt : (Finset.univ.filter (fun x => core x ∈ Y)).card + missing.card = 3999 := by
      unfold missing
      rw [Finset.card_filter_add_card_filter_not,Finset.card_univ,hL]
    by_contra! hn
    obtain ⟨S,hS,hs⟩ := Finset.exists_subset_card_eq
      (show 2000 ≤ (Finset.univ.filter (fun x => core x ∈ Y)).card by omega)
    apply forbid (fun _ => ∅,fun _ => S.image core)
    · exact ⟨fun _ => ⟨Or.inl ⟨rfl,S,hs,rfl⟩,disjoint_bot_left⟩,
        fun _ _ _ => disjoint_bot_left,Or.inl (fun _ _ => rfl)⟩
    · intro j
      refine ⟨disjoint_bot_left,?_⟩
      intro v hv
      obtain ⟨x,hx,rfl⟩ := Finset.mem_image.mp hv
      exact (Finset.mem_filter.mp (hS hx)).2
  have abundant (n : ℕ) (hn : n = 2 ∨ n = 4) : 24000 ≤ (pool n \ Y).card := by
    obtain ⟨f,hf,df⟩ := sixSets missing 300 (by omega)
    have good : ∃ j, ∀ S ∈ (f j).powersetCard n, ¬ blk S ⊆ Y := by
      by_contra! h
      choose T hT ht using h
      have sub (j : Fin 6) : T j ⊆ f j := (Finset.mem_powersetCard.mp (hT j)).1
      have cnt (j : Fin 6) : (T j).card = n := (Finset.mem_powersetCard.mp (hT j)).2
      have dj (j l : Fin 6) (hjl : j ≠ l) : Disjoint (T j) (T l) :=
        Disjoint.mono (sub j) (sub l) (df j l hjl)
      apply forbid (fun j => (T j).image core,fun j => blk (T j))
      · refine ⟨fun j => ⟨Or.inr (Or.inl ⟨T j,by rw [cnt]; exact hn,rfl,rfl⟩),?_⟩,
          ?_,Or.inr ?_⟩
        · rw [Finset.disjoint_left]
          intro v hv hw
          obtain ⟨x,_,rfl⟩ := Finset.mem_image.mp hv
          obtain ⟨t,_,he⟩ := Finset.mem_image.mp hw
          cases he
        · intro j l hj
          rw [Finset.disjoint_left]
          intro v hv hw
          obtain ⟨x,hx,rfl⟩ := Finset.mem_image.mp hv
          obtain ⟨y,hy,he⟩ := Finset.mem_image.mp hw
          exact Finset.disjoint_left.mp (dj j l hj) hx (ic he ▸ hy)
        · intro j l hj
          rw [Finset.disjoint_left]
          intro v hv hw
          obtain ⟨t,_,rfl⟩ := Finset.mem_image.mp hv
          obtain ⟨r,_,he⟩ := Finset.mem_image.mp hw
          obtain ⟨x,hx⟩ := Finset.card_pos.mp (show 0 < (T l).card by rw [cnt]; omega)
          exact Finset.disjoint_left.mp (dj j l hj) (key he ▸ hx) hx
      · intro j
        refine ⟨?_,ht j⟩
        rw [Finset.disjoint_left]
        intro v hv
        obtain ⟨x,hx,rfl⟩ := Finset.mem_image.mp hv
        exact (Finset.mem_filter.mp ((hf j).1 (sub j hx))).2
    obtain ⟨j,hj⟩ := good
    let project := fun v : V => match v with
      | .inr (.inl (S,_)) => S
      | _ => (∅ : Finset L)
    have sub : (f j).powersetCard n ⊆ (pool n \ Y).image project := by
      intro S hs
      obtain ⟨v,hv,hy⟩ := Finset.not_subset.mp (hj S hs)
      obtain ⟨t,_,rfl⟩ := Finset.mem_image.mp hv
      exact Finset.mem_image.mpr ⟨cell S t,Finset.mem_sdiff.mpr
        ⟨Finset.mem_filter.mpr ⟨Finset.mem_univ _,S,(Finset.mem_powersetCard.mp hs).2,t,rfl⟩,hy⟩,rfl⟩
    apply le_trans _ ((Finset.card_le_card sub).trans Finset.card_image_le)
    rw [Finset.card_powersetCard,(hf j).2]
    have hbound : n.factorial * 24000 ≤ Nat.descFactorial 300 n := by
      rcases hn with rfl | rfl <;> decide
    rw [Nat.descFactorial_eq_factorial_mul_choose] at hbound
    exact Nat.le_of_mul_le_mul_left hbound (Nat.factorial_pos n)
  obtain ⟨z,hz⟩ := picked
  let a := (tag z).1.val
  let b := (tag z).2.val
  let c := 3998 - a - b
  have ha : a < 201 := (tag z).1.isLt
  have hb : b < 201 := (tag z).2.isLt
  have hc : c ≤ 3998 := (Nat.sub_le _ _).trans (Nat.sub_le _ _)
  have hm : 2000 ≤ (roots \ Y).card := by
    have hs : missing.image core ⊆ roots \ Y := by
      intro v hv
      obtain ⟨x,hx,rfl⟩ := Finset.mem_image.mp hv
      exact Finset.mem_sdiff.mpr ⟨Finset.mem_image.mpr ⟨x,Finset.mem_univ _,rfl⟩,
        (Finset.mem_filter.mp hx).2⟩
    have := Finset.card_le_card hs
    rw [Finset.card_image_of_injective _ ic] at this
    exact misses.trans this
  obtain ⟨R,hR,dR⟩ := sixSets (roots \ Y) a (by omega)
  obtain ⟨P,hP,dP⟩ := sixSets (pool 2 \ Y) b
    (le_trans (by omega : 6*b ≤ 24000) (abundant 2 (Or.inl rfl)))
  obtain ⟨Q,hQ,dQ⟩ := sixSets (pool 4 \ Y) c
    (le_trans (by omega : 6*c ≤ 24000) (abundant 4 (Or.inr rfl)))
  let F := fun j => R j ∪ P j ∪ Q j
  have rs (j) : R j ⊆ roots := (hR j).1.trans Finset.sdiff_subset
  have ps (j) : P j ⊆ pool 2 := (hP j).1.trans Finset.sdiff_subset
  have qs (j) : Q j ⊆ pool 4 := (hQ j).1.trans Finset.sdiff_subset
  have drp (j l) := Disjoint.mono (rs j) (ps l) (rp 2)
  have drq (j l) := Disjoint.mono (rs j) (qs l) (rp 4)
  have dpq (j l) := Disjoint.mono (ps j) (qs l) pq
  apply forbid (F,fun _ => {anchor z})
  · refine ⟨fun j => ⟨Or.inr (Or.inr ⟨z,?_,?_,?_,rfl⟩),?_⟩,?_,Or.inl (fun _ _ => rfl)⟩
    · change (F j).card = _
      unfold F
      rw [Finset.card_union_of_disjoint (Finset.disjoint_union_left.mpr
        ⟨drq j j,dpq j j⟩),Finset.card_union_of_disjoint (drp j j),(hR j).2,(hP j).2,(hQ j).2]
      unfold c
      omega
    · have he : F j ∩ roots = R j := by
        ext v
        simp only [F,Finset.mem_inter,Finset.mem_union]
        have h1 : v ∈ roots → v ∉ pool 2 := fun h => Finset.disjoint_left.mp (rp 2) h
        have h2 : v ∈ roots → v ∉ pool 4 := fun h => Finset.disjoint_left.mp (rp 4) h
        constructor
        · rintro ⟨(hv | hv) | hv,hr⟩
          · exact hv
          · exact (h1 hr (ps j hv)).elim
          · exact (h2 hr (qs j hv)).elim
        · exact fun hv => ⟨Or.inl (Or.inl hv),rs j hv⟩
      exact (congrArg Finset.card he).trans (hR j).2
    · have he : F j ∩ pool 2 = P j := by
        ext v
        simp only [F,Finset.mem_inter,Finset.mem_union]
        have h1 : v ∈ roots → v ∉ pool 2 := fun h => Finset.disjoint_left.mp (rp 2) h
        have h2 : v ∈ pool 2 → v ∉ pool 4 := fun h => Finset.disjoint_left.mp pq h
        constructor
        · rintro ⟨(hv | hv) | hv,hr⟩
          · exact (h1 (rs j hv) hr).elim
          · exact hv
          · exact (h2 hr (qs j hv)).elim
        · exact fun hv => ⟨Or.inl (Or.inr hv),ps j hv⟩
      exact (congrArg Finset.card he).trans (hP j).2
    · change Disjoint (F j) {anchor z}
      rw [Finset.disjoint_singleton_right]
      intro h
      rcases Finset.mem_union.mp h with h | h
      · rcases Finset.mem_union.mp h with h | h
        · exact ra z (rs j h)
        · exact pa 2 z (ps j h)
      · exact pa 4 z (qs j h)
    · intro j l h
      change Disjoint (F j) (F l)
      simp only [F,Finset.disjoint_union_left,Finset.disjoint_union_right]
      exact ⟨⟨⟨⟨dR j l h,(drp l j).symm⟩,(drq l j).symm⟩,
        ⟨⟨drp j l,dP j l h⟩,(dpq l j).symm⟩⟩,⟨⟨drq j l,dpq j l⟩,dQ j l h⟩⟩
  · intro j
    refine ⟨?_,Finset.singleton_subset_iff.mpr hz⟩
    rw [Finset.disjoint_left]
    intro v hv
    rcases Finset.mem_union.mp hv with h | h
    · rcases Finset.mem_union.mp h with h | h
      · exact (Finset.mem_sdiff.mp ((hR j).1 h)).2
      · exact (Finset.mem_sdiff.mp ((hP j).1 h)).2
    · exact (Finset.mem_sdiff.mp ((hQ j).1 h)).2
