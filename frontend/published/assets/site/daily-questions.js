// Both languages use the same calendar order and Lean code. Answers index the choices from zero.
export function dailyQuestions(english) {
  const t = (zh, en) => english ? en : zh;
  return [
    {
      title: t('康托尔对角线的最后一步', 'Cantor’s diagonal contradiction'),
      code: `example {α : Type} (f : α → Set α) :
    ¬ Function.Surjective f := by
  intro hf
  obtain ⟨x, hx⟩ := hf {a | a ∉ f a}
  have d : x ∈ f x ↔ x ∉ f x := ⟦1⟧
  have hn : x ∉ f x := ⟦2⟧
  exact hn (d.mpr hn)`,
      steps: [
        {
          choices: ['Set.ext_iff.mp hx.symm x', 'Set.ext_iff.mp hx x', 'Set.ext_iff.mpr hx x'],
          answer: 1,
          hint: t('把集合相等的证明作用到元素 x 上，注意等号方向。', 'Specialise equality of sets at x, keeping the direction of hx.'),
        },
        {
          choices: ['fun h => d.mpr h h', 'fun h => h (d.mp h)', 'fun h => d.mp h h'],
          answer: 2,
          hint: t('先假设 h : x ∈ f x。哪一侧能把 h 变成它自己的否定？', 'Assume h : x ∈ f x. Which direction turns h into its own negation?'),
        },
      ],
      proof: t(
        '把 hx 展开到 x 上得到 d。若 h 成立，d.mp h 就能反驳 h。反过来，d.mpr 又把刚证出的 hn 送回正命题，产生矛盾。',
        'Evaluating hx at x gives d. A proof h would be refuted by d.mp h. Conversely, d.mpr turns that refutation hn back into a proof, giving a contradiction.',
      ),
    },
    {
      title: t('让有限和逐项相消', 'Telescoping a finite sum'),
      code: `example (f : ℕ → ℤ) (n : ℕ) :
    (∑ k ∈ Finset.range n, (f (k + 1) - f k))
      = f n - f 0 := by
  induction n with
  | zero => simp
  | succ n ih =>
    rw [⟦1⟧, ih]
    exact ⟦2⟧`,
      steps: [
        {
          choices: ['Finset.sum_range_succ', 'Finset.sum_range_succ\'', 'Finset.sum_add_distrib'],
          answer: 0,
          hint: t('归纳假设从下标 0 开始。拆出哪一项才能保留原来的前缀？', 'The induction hypothesis starts at 0. Split off the term that leaves the original prefix intact.'),
        },
        {
          choices: ['sub_add_sub_cancel\' _ _ _', 'sub_add_sub_cancel _ _ _', 'sub_sub _ _ _'],
          answer: 0,
          hint: t('重写后是 (b − a) + (c − b)。检查相消项各自在加号的哪一侧。', 'After rewriting you have (b − a) + (c − b). Check which side of the sum contains each cancelling term.'),
        },
      ],
      proof: t(
        '先拆出末项，再用 ih 替换前缀。带撇号的引理按相反的加数顺序消去 f n。',
        'Extract the last summand and rewrite the prefix using ih. The primed cancellation lemma handles the reversed order of the two differences.',
      ),
    },
    {
      title: t('沿复合映射传递极限', 'Transport a limit through composition'),
      code: `open Filter in
example {α β γ : Type} {l : Filter α}
    {m : Filter β} {u : Filter γ}
    {f : α → β} {g : β → γ} {s : Set γ}
    (hf : Tendsto f l m) (hg : Tendsto g m u)
    (hs : s ∈ u) : ∀ᶠ x in l, g (f x) ∈ s := by
  have h : Tendsto (g ∘ f) l u := ⟦1⟧
  exact ⟦2⟧`,
      steps: [
        {
          choices: ['hf.comp hg', 'hg.comp (hf.comp hg)', 'hg.comp hf'],
          answer: 2,
          hint: t('先写外层函数的 Tendsto 证明，再接内层函数的证明。', 'Start with the Tendsto proof for the outer function.'),
        },
        {
          choices: ['hf.eventually hs', 'h.eventually hs', 'hg.eventually hs'],
          answer: 1,
          hint: t('要把 u 中的性质一直拉回 l，不能停在中间的 m。', 'Pull membership in u all the way back to l, passing through m.'),
        },
      ],
      proof: t(
        '复合后的 h 连接 l 与 u。把 s ∈ u 看成最终成立的成员关系，h.eventually 将它沿 g ∘ f 拉回。',
        'The composed limit connects l to u. Regard s ∈ u as eventual membership and pull it back along g ∘ f with h.eventually.',
      ),
    },
    {
      title: t('复合为零时，像落在哪里？', 'Where does the image land?'),
      code: `example {V W U : Type} [AddCommGroup V]
    [AddCommGroup W] [AddCommGroup U]
    (f : V →+ W) (g : W →+ U)
    (h : g.comp f = 0) : f.range ≤ g.ker := by
  intro y hy
  obtain ⟨x, rfl⟩ := ⟦1⟧
  change g (f x) = 0
  exact ⟦2⟧`,
      steps: [
        {
          choices: ['(AddMonoidHom.mem_ker).mp hy', '(AddMonoidHom.mem_range (f := g)).mp hy', '(AddMonoidHom.mem_range).mp hy'],
          answer: 2,
          hint: t('hy 给出像中的元素，要取出一个原像。', 'Unpack membership in the range to obtain a preimage.'),
        },
        {
          choices: ['DFunLike.congr_fun h x', 'congrFun h x', 'DFunLike.congr_fun h.symm x'],
          answer: 0,
          hint: t('h 是两个捆绑同态之间的等式，先考虑它们怎样被当作函数使用。', 'The equality h is between bundled homomorphisms. Consider their coercions to functions.'),
        },
      ],
      proof: t(
        '取出原像 x 并代换 y。DFunLike.congr_fun 允许把同态等式在 x 处求值，得到 g (f x) = 0。',
        'Unpack a preimage x and substitute for y. Evaluating the bundled equality with DFunLike.congr_fun gives g (f x) = 0.',
      ),
    },
    {
      title: t('左右逆为什么相等？', 'Why do two inverses agree?'),
      code: `example {α β : Type} {f : α → β} {g h : β → α}
    (hl : Function.LeftInverse g f)
    (hr : Function.RightInverse h f) : g = h := by
  funext b
  calc
    g b = g (f (h b)) := ⟦1⟧
    _ = h b := ⟦2⟧`,
      steps: [
        {
          choices: ['congrArg g (hr b)', 'congrArg g (hr b).symm', 'congrArg h (hr b).symm'],
          answer: 1,
          hint: t('要从 b 走到 f (h b)，再把等式送进 g。', 'Move from b to f (h b), then lift the equality through g.'),
        },
        {
          choices: ['hl (g b)', 'hl (h b)', '(hl (h b)).symm'],
          answer: 1,
          hint: t('把 g (f x) 化简到 x。这个 x 的类型是什么？', 'Reduce g (f x) to x. What term plays the role of x?'),
        },
      ],
      proof: t(
        '右逆给出 f (h b) = b，先反向替换，再在 h b 处使用左逆。两条等式首尾相接给出逐点相等。',
        'Reverse the right-inverse equation inside g, then use the left inverse at h b. Together these give pointwise equality.',
      ),
    },
    {
      title: t('从子类型中取回等式', 'Recover equality in a subtype'),
      code: `example {α β : Type} {p : α → Prop} {f : α → β}
    (hf : Set.InjOn f {x | p x}) :
    Function.Injective (fun x : Subtype p => f x.val) := by
  intro x y h
  have e : x.val = y.val := ⟦1⟧
  exact ⟦2⟧`,
      steps: [
        {
          choices: ['hf x.property y.property h', 'hf y.property x.property h', 'hf x.property x.property h'],
          answer: 0,
          hint: t('InjOn 先要两个成员证明，再要按同一顺序写出的像相等。', 'InjOn takes two membership proofs followed by equality of the images in that order.'),
        },
        {
          choices: ['congrArg Subtype.val e', 'Subtype.ext e.symm', 'Subtype.ext e'],
          answer: 2,
          hint: t('此时已有底层值相等，要把它提升为子类型元素相等。', 'Lift equality of underlying values to equality of subtype elements.'),
        },
      ],
      proof: t(
        '成员证明由 x.property 和 y.property 提供。Subtype.ext 只需要值相等，因为证明字段具有证明无关性。',
        'The property fields provide membership. Subtype.ext only needs equality of the values because the remaining fields are proofs.',
      ),
    },
    {
      title: t('并集计数中缺了哪一项？', 'Count a union without double counting'),
      code: `example {α : Type} [DecidableEq α]
    (s t : Finset α) (h : s.card + t.card = 17)
    (hu : (s ∪ t).card = 12) : (s ∩ t).card = 5 := by
  have e := ⟦1⟧
  rw [hu, h] at e
  exact ⟦2⟧`,
      steps: [
        {
          choices: ['Finset.card_union_add_card_inter t s', 'Finset.card_union_add_card_inter s t', 'Finset.card_union_le s t'],
          answer: 1,
          hint: t('先找一个同时包含并集和交集基数的等式，顺序要匹配 hu。', 'Look for an equality with both cardinalities in the order used by hu.'),
        },
        {
          choices: ['Nat.add_left_cancel e', 'Nat.add_right_cancel e', 'Nat.add_left_cancel e.symm'],
          answer: 0,
          hint: t('目标可以把 17 看作 12 + 5，左侧共同的加数是什么？', 'Read 17 as 12 + 5. Which summand appears on the left of both sides?'),
        },
      ],
      proof: t(
        '容斥公式先化为 12 + |s ∩ t| = 17。把右端看成 12 + 5 后，消去共同的左加数即可。',
        'Inclusion–exclusion gives 12 + |s ∩ t| = 17. Interpret the right side as 12 + 5, then cancel the common left summand.',
      ),
    },
    {
      title: t('广义归纳中的累加器', 'Generalize the accumulator'),
      code: `example {α : Type} (xs ys : List α) :
    (xs ++ ys).reverse = ys.reverse ++ xs.reverse := by
  ⟦1⟧ with
  | nil => simp
  | cons a xs ih =>
    rw [List.cons_append, List.reverse_cons,
        List.reverse_cons, ih ys, ⟦2⟧]`,
      steps: [
        {
          choices: ['induction xs generalizing ys', 'induction xs', 'induction ys generalizing xs'],
          answer: 0,
          hint: t('后面写的是 ih ys。归纳假设必须还能接收一个列表。', 'The proof applies ih to ys. Which induction leaves a list argument in the hypothesis?'),
        },
        {
          choices: ['← List.cons_append', 'List.append_assoc', 'List.reverse_append'],
          answer: 1,
          hint: t('观察逆序后单元素列表 [a] 的位置，括号需要向右结合。', 'Look for the singleton [a] after reversing. The appends need to associate to the right.'),
        },
      ],
      proof: t(
        '把 ys 泛化后，ih 对任意后缀都成立。代入 ys 后只剩两种括号位置，用连接的结合律消去差异。',
        'Generalizing ys makes ih valid for any suffix. After specializing to ys, associativity moves the singleton into the last append.',
      ),
    },
    {
      title: t('从生成元推广到整个张成空间', 'Extend from generators to the span'),
      code: `example {K V : Type} [Field K] [AddCommGroup V]
    [Module K V] {S : Set V} (W : Submodule K V)
    (h : S ⊆ W) {x : V} (hx : x ∈ Submodule.span K S) :
    x ∈ W := by
  have hs : Submodule.span K S ≤ W := ⟦1⟧
  exact ⟦2⟧`,
      steps: [
        {
          choices: ['Submodule.span_le.mp h', 'Submodule.subset_span h', 'Submodule.span_le.mpr h'],
          answer: 2,
          hint: t('span 是包含生成集的最小子模。哪一方向把集合包含变成子模的序关系？', 'The span is the least submodule containing the generators. Transport a set inclusion to the submodule order.'),
        },
        {
          choices: ['hs x hx', 'h hx', 'hs hx'],
          answer: 2,
          hint: t('子模上的 ≤ 展开为包含关系，元素本身是隐式参数。', 'Submodule order unfolds to inclusion with an implicit element argument.'),
        },
      ],
      proof: t(
        'span_le 将生成集上的包含关系提升到张成空间。hs 隐式推断元素 x，只需要成员证明 hx。',
        'span_le lifts the inclusion to the span. The element x is implicit in hs, so supplying the membership proof hx is sufficient.',
      ),
    },
    {
      title: t('共轭如何穿过乘积？', 'Conjugate a product'),
      code: `example {G : Type} [Group G] (a b c : G) :
    a * (b * c) * a⁻¹ =
      (a * b * a⁻¹) * (a * c * a⁻¹) := by
  have h : a⁻¹ * (a * (c * a⁻¹)) = c * a⁻¹ := ⟦1⟧
  ⟦2⟧`,
      steps: [
        {
          choices: ['mul_inv_cancel_left a _', 'inv_mul_cancel_left a _', 'inv_mul_cancel_right _ a'],
          answer: 1,
          hint: t('消掉的顺序是 a⁻¹、a，它们位于乘积的左端。', 'The factors to cancel are a⁻¹ then a, on the left of the product.'),
        },
        {
          choices: ['simp only [← mul_assoc, h]', 'rw [h, mul_assoc]', 'simp only [mul_assoc, h]'],
          answer: 2,
          hint: t('要让 h 的左端出现，先把所有连乘向右结合。', 'Make the left side of h appear by reassociating each product to the right.'),
        },
      ],
      proof: t(
        '群乘法可以结合，未必可以交换。向右结合后，右侧内部恰好出现 h 的左式，消去逆元后两侧一致。',
        'Group multiplication is associative even without commutativity. Right association exposes the exact subterm in h and cancels the adjacent inverse pair.',
      ),
    },
    {
      title: t('把两个最终成立的条件合并', 'Combine two eventual properties'),
      code: `open Filter in
example {α : Type} {l : Filter α} {P Q : α → Prop}
    (hp : ∀ᶠ x in l, P x) (hq : ∀ᶠ x in l, Q x) :
    ∀ᶠ x in l, Q x ∧ P x := by
  have both : ∀ᶠ x in l, P x ∧ Q x := ⟦1⟧
  exact ⟦2⟧`,
      steps: [
        {
          choices: ['And.intro hp hq', 'hp.and hq', 'hq.and hp'],
          answer: 1,
          hint: t('目标的 ∧ 在 ∀ᶠ 内部。两个最终成立的性质需要在同一个点成立。', 'The conjunction sits inside ∀ᶠ. Combine both properties at a common point.'),
        },
        {
          choices: ['both.mono fun _ h => h.symm', 'both.mono fun _ h => h', 'both.symm'],
          answer: 0,
          hint: t('先进入逐点蕴含，才能交换合取的两个分量。', 'Enter a pointwise implication before swapping the two parts of the conjunction.'),
        },
      ],
      proof: t(
        'Eventually.and 在两个事件的交上给出逐点合取。Eventually.mono 再将每个点的 P ∧ Q 改写为 Q ∧ P。',
        'Eventually.and gives a pointwise conjunction on the intersection. Eventually.mono then swaps the two components at each point.',
      ),
    },
    {
      title: t('从差的平方推出上界', 'Extract a bound from a square'),
      code: `example (x y : ℝ) (h : x + y = 1) : x * y ≤ 1 / 4 := by
  have e : (x + y) ^ 2 = 1 := by ⟦1⟧
  ⟦2⟧`,
      steps: [
        {
          choices: ['rw [← h, one_pow]', 'rw [add_sq, h]', 'rw [h, one_pow]'],
          answer: 2,
          hint: t('先保留 x + y 这个整体，让 h 恰好匹配。', 'Preserve x + y as a subterm so h can match it.'),
        },
        {
          choices: ['nlinarith [sq_nonneg x, sq_nonneg y]', 'nlinarith [sq_nonneg (x + y)]', 'nlinarith [sq_nonneg (x - y)]'],
          answer: 2,
          hint: t('需要展开一个新的平方，交叉项的符号要和 e 中的相反。', 'Expand a second square whose cross term has the opposite sign to the one in e.'),
        },
      ],
      proof: t(
        '两式相减给出 4xy = 1 − (x − y)²。nlinarith 展开并归一化多项式，再由平方非负推出上界。',
        'Subtracting the squares gives 4xy = 1 − (x − y)². nlinarith normalizes the polynomials and applies nonnegativity of the second square.',
      ),
    },
    {
      title: t('两个极限，哪一步需要非平凡性？', 'When is a limit unique?'),
      code: `open Filter Topology in
example {α X : Type} [TopologicalSpace X] [T2Space X]
    {l : Filter α} [l.NeBot] {f g : α → X} {a b : X}
    (ha : Tendsto f l (𝓝 a)) (hb : Tendsto g l (𝓝 b))
    (e : f =ᶠ[l] g) : a = b := by
  have h : Tendsto f l (𝓝 b) := ⟦1⟧
  exact ⟦2⟧`,
      steps: [
        {
          choices: ['hb.congr\' e.symm', 'hb.congr\' e', 'ha.congr\' e'],
          answer: 0,
          hint: t('从 g 的极限出发，要把 g 换成 f。检查最终相等的方向。', 'Start with the limit of g and replace g by f. Check the direction of eventual equality.'),
        },
        {
          choices: ['tendsto_nhds_unique ha h', 'tendsto_nhds_unique ha hb', 'tendsto_nhds_unique h ha'],
          answer: 0,
          hint: t('唯一性要求同一函数、同一非平凡滤子，再按等式的方向排列极限。', 'Uniqueness requires one function on one nontrivial filter. Match the order of the limits.'),
        },
      ],
      proof: t(
        '先用最终相等把两个极限统一到 f。T2Space 给出分离性，NeBot 排除对所有点都收敛的底滤子，因此极限唯一。',
        'Eventual equality transports both limits to f. The Hausdorff condition separates distinct points, and NeBot excludes the bottom filter, which converges to every point.',
      ),
    },
    {
      title: t('用反单调性翻转两次', 'Reverse the order twice'),
      code: `example {α β γ : Type} [Preorder α] [Preorder β]
    [Preorder γ] {f : α → β} {g : β → γ}
    (hf : StrictAnti f) (hg : StrictAnti g) :
    StrictMono (g ∘ f) := by
  intro a b hab
  have h : f b < f a := ⟦1⟧
  exact ⟦2⟧`,
      steps: [
        {
          choices: ['hf.antitone hab.le', 'hf hab', 'hf hab.le'],
          answer: 1,
          hint: t('中间结果是严格不等式，先检查 hab 的类型。', 'Check the type of hab. The intermediate inequality must be strict.'),
        },
        {
          choices: ['hg h.le', 'hg h', 'hg.antitone h.le'],
          answer: 1,
          hint: t('第二次反向后要得到 g (f a) < g (f b)，仍要保留严格性。', 'Reverse the inequality again while preserving strictness.'),
        },
      ],
      proof: t(
        '第一次严格反单调把 a < b 变成 f b < f a，第二次再反向。复合函数在目标处按定义展开。',
        'Strict antitonicity first gives f b < f a and then reverses it again. Function composition unfolds definitionally in the goal.',
      ),
    },
    {
      title: t('在伴随关系里搬运上界', 'Move a bound across an adjunction'),
      code: `example {α β : Type} [Preorder α] [Preorder β]
    {l : α → β} {u : β → α} (gc : GaloisConnection l u)
    {a b : α} (h : a ≤ b) : l a ≤ l b := by
  have unit : b ≤ u (l b) := ⟦1⟧
  exact ⟦2⟧`,
      steps: [
        {
          choices: ['(gc b (l b)).mpr le_rfl', '(gc a (l b)).mp le_rfl', '(gc b (l b)).mp le_rfl'],
          answer: 2,
          hint: t('先写出 l b ≤ l b ↔ b ≤ u (l b)，自反性证明的是哪一边？', 'Write l b ≤ l b ↔ b ≤ u (l b). Which side follows by reflexivity?'),
        },
        {
          choices: ['(gc a (l b)).mpr (h.trans unit)', '(gc a (l b)).mp (h.trans unit)', '(gc b (l a)).mpr (unit.trans h)'],
          answer: 0,
          hint: t('传递性给出 a ≤ u (l b)。目标要把左伴随移回左侧。', 'Transitivity gives a ≤ u (l b). Move the left adjoint back to the left side.'),
        },
      ],
      proof: t(
        '把 l b ≤ l b 穿过伴随得到单位不等式。与 h 传递后沿反方向穿回，就得到左伴随的单调性。',
        'Transport reflexivity across the adjunction to obtain the unit inequality. Compose with h and transport back to prove monotonicity of the left adjoint.',
      ),
    },
    {
      title: t('核为零怎样推出单射？', 'A trivial kernel forces injectivity'),
      code: `example {K V W : Type} [Field K] [AddCommGroup V]
    [AddCommGroup W] [Module K V] [Module K W]
    (f : V →ₗ[K] W) (hk : LinearMap.ker f = ⊥) :
    Function.Injective f := by
  intro x y h
  have hm : x - y ∈ LinearMap.ker f := by
    ⟦1⟧
  rw [hk, Submodule.mem_bot] at hm
  exact ⟦2⟧`,
      steps: [
        {
          choices: ['rw [LinearMap.mem_ker, map_sub, h, sub_self]', 'rw [LinearMap.mem_ker, h, map_sub, sub_self]', 'rw [LinearMap.mem_ker, map_sub, sub_self, h]'],
          answer: 0,
          hint: t('h 只能匹配 f x。先让 f 作用到减号两侧。', 'The equality h matches f x. Distribute f over the difference first.'),
        },
        {
          choices: ['sub_eq_zero.mpr hm', 'sub_eq_zero.mp (Eq.symm hm)', 'sub_eq_zero.mp hm'],
          answer: 2,
          hint: t('hm 断言的是差为零。要得到 x = y，请找等价式的正向。', 'The hypothesis now says that the difference vanishes. Convert this to equality.'),
        },
      ],
      proof: t(
        '先把 x − y 放进核。零子模只含零向量，因此 x − y = 0，接着用 sub_eq_zero 就能恢复输入相等。',
        'Place x − y in the kernel. The bottom submodule contains only zero, so sub_eq_zero converts the resulting equation into equality of inputs.',
      ),
    },
    {
      title: t('紧集上的最小值落在哪里？', 'Where is the minimum attained?'),
      code: `example {s : Set ℝ} (hs : IsCompact s) (hne : s.Nonempty)
    (f : ℝ → ℝ) (hf : Continuous f) :
    ∃ x ∈ s, ∀ y ∈ s, f x ≤ f y := by
  obtain ⟨x, hx, hmin⟩ := ⟦1⟧
  refine ⟨x, hx, ?_⟩
  intro y hy
  exact ⟦2⟧`,
      steps: [
        {
          choices: ['hs.exists_isMaxOn hne hf.continuousOn', 'hs.exists_isMinOn hne hf.continuousAt', 'hs.exists_isMinOn hne hf.continuousOn'],
          answer: 2,
          hint: t('极值定理要求在 s 上连续，并且方向由 f x ≤ f y 决定。', 'The extremum theorem needs continuity on s and the direction f x ≤ f y.'),
        },
        {
          choices: ['hmin hx', 'hmin hy', 'le_antisymm (hmin hy) (hmin hx)'],
          answer: 1,
          hint: t('IsMinOn 可以应用到任意 y ∈ s，比较点由成员证明推断。', 'Apply IsMinOn to the membership proof for the comparison point.'),
        },
      ],
      proof: t(
        '紧性、非空性和连续性给出一个取到最小值的点。hmin 接收 hy 后，给出的正是 f x ≤ f y。',
        'Compactness, nonemptiness and continuity produce a minimizer. Applying its minimality to hy yields f x ≤ f y.',
      ),
    },
    {
      title: t('沿等式搬运依赖类型', 'Transport a dependent value'),
      code: `example {α : Type} (P : α → Type) {x y : α}
    (h : x = y) (v : P x) :
    ∃ w : P y, (h.symm ▸ w : P x) = v := by
  refine ⟨⟦1⟧, ?_⟩
  ⟦2⟧`,
      steps: [
        {
          choices: ['h ▸ v', 'cast (congrArg P h.symm) v', 'Eq.mpr (congrArg P h) v'],
          answer: 0,
          hint: t('见证的类型是 P y。要沿着 x 到 y 的方向移动 v。', 'The witness has type P y. Transport v from x to y.'),
        },
        {
          choices: ['rfl', 'cases h; rfl', 'cases v; rfl'],
          answer: 1,
          hint: t('先对相等证明做消去，两个方向的搬运才会按定义约化。', 'Eliminate the equality proof so that both transports reduce definitionally.'),
        },
      ],
      proof: t(
        '先沿 h 得到类型为 P y 的见证。对 h 做等式归纳后，往返两次搬运都成为沿 rfl 的搬运，目标按定义成立。',
        'Transport along h to construct the witness. Equality induction reduces both transports to transport along rfl, so reflexivity finishes the proof.',
      ),
    },
    {
      title: t('擦掉一项后，和能否变大？', 'Can erasing a term increase the sum?'),
      code: `example {α : Type} [DecidableEq α] (s : Finset α)
    (f : α → ℤ) {a : α} (ha : a ∈ s) (h : 0 ≤ f a) :
    ∑ x ∈ s.erase a, f x ≤ ∑ x ∈ s, f x := by
  have e : (∑ x ∈ s.erase a, f x) + f a = ∑ x ∈ s, f x :=
    ⟦1⟧
  rw [← e]
  exact ⟦2⟧`,
      steps: [
        {
          choices: ['Finset.add_sum_erase _ _ ha', 'Finset.sum_erase_add _ _ h', 'Finset.sum_erase_add _ _ ha'],
          answer: 2,
          hint: t('哪条分解公式把被擦掉的一项放在加号右边？', 'Which decomposition puts the erased term on the right of the sum?'),
        },
        {
          choices: ['le_add_of_nonneg_left h', 'le_add_of_nonneg_right h', 'add_le_of_nonpos_right h'],
          answer: 1,
          hint: t('目标形如 a ≤ a + b，只知道新增的右项非负。', 'The goal is a ≤ a + b, with nonnegativity of the new term on the right.'),
        },
      ],
      proof: t(
        '用成员证明 ha 把原和拆成剩余部分加 f a。只需 f a 非负，其他各项的符号无关。',
        'Use ha to split the sum into the remaining terms plus f a. Only f a needs to be nonnegative, regardless of the signs of the other terms.',
      ),
    },
    {
      title: t('闭集的原像和交集', 'Intersect two closed preimages'),
      code: `example {X Y : Type} [TopologicalSpace X]
    [TopologicalSpace Y] {f g : X → Y}
    (hf : Continuous f) (hg : Continuous g)
    {s t : Set Y} (hs : IsClosed s) (ht : IsClosed t) :
    IsClosed {x | f x ∈ s ∧ g x ∈ t} := by
  have h : IsClosed (f ⁻¹' s) := ⟦1⟧
  exact ⟦2⟧`,
      steps: [
        {
          choices: ['hs.preimage hg', 'hs.preimage hf', 'ht.preimage hf'],
          answer: 1,
          hint: t('原像 f ⁻¹\' s 的两个参数分别来自闭集 s 和连续函数 f。', 'Match both the closed set s and the continuous map f in the required preimage.'),
        },
        {
          choices: ['h.inter (ht.preimage hg)', '(ht.preimage hg).inter h', 'h.union (ht.preimage hg)'],
          answer: 0,
          hint: t('逐点的 ∧ 展开自集合交。注意 Lean 是否会自动交换交集两侧。', 'Pointwise conjunction unfolds from set intersection. Does Lean swap the operands definitionally?'),
        },
      ],
      proof: t(
        '闭集在连续映射下的原像仍然闭。目标的谓词恰好是两个原像交集的定义，顺序也必须一致。',
        'Each preimage is closed by continuity. Their intersection unfolds to the predicate in the goal, in the specified order.',
      ),
    },
    {
      title: t('稠密序中的反证法', 'Argue by contradiction in a dense order'),
      code: `example {α : Type} [LinearOrder α] [DenselyOrdered α]
    {x y : α} (h : ∀ z, z < x → z ≤ y) : x ≤ y := by
  by_contra hn
  obtain ⟨z, hyz, hzx⟩ := ⟦1⟧
  exact ⟦2⟧`,
      steps: [
        {
          choices: ['exists_between (lt_of_not_ge hn)', 'exists_between (le_of_not_gt hn)', 'exists_between (not_lt.mp hn)'],
          answer: 0,
          hint: t('将 ¬ x ≤ y 转为反向的严格不等式，再利用稠密性。', 'Convert ¬ x ≤ y into a reversed strict inequality before using density.'),
        },
        {
          choices: ['(not_lt.mpr (h z hzx)) hzx', '(not_le.mpr hzx) (h z hyz)', '(not_le.mpr hyz) (h z hzx)'],
          answer: 2,
          hint: t('用 h 把 z < x 变成 z ≤ y，哪条严格不等式排除了它？', 'Apply h to z < x to obtain z ≤ y. Which strict inequality precludes that bound?'),
        },
      ],
      proof: t(
        '若 x ≤ y 不成立，则 y < x。由稠密性取中间点 z，h 又强迫 z ≤ y，与 y < z 矛盾。',
        'If x ≤ y fails, then y < x. Density provides an intermediate z. Applying h forces z ≤ y, contradicting y < z.',
      ),
    },
    {
      title: t('把归纳假设用在更小的数上', 'Recurse on a smaller index'),
      code: `example (P : ℕ → Prop) (base : P 0)
    (step : ∀ n : ℕ, P (n / 2) → P (n + 1)) (m : ℕ) :
    P m := by
  induction m using ⟦1⟧ with
  | ind m ih =>
    cases m with
    | zero => exact base
    | succ n => exact step n (⟦2⟧)`,
      steps: [
        {
          choices: ['Nat.rec', 'Nat.twoStepInduction', 'Nat.strong_induction_on'],
          answer: 2,
          hint: t('归纳步要跳到 n / 2，需要一个可应用于任意更小下标的假设。', 'The step jumps to n / 2. You need a hypothesis valid at every smaller index.'),
        },
        {
          choices: ['ih (n / 2) (by omega)', 'ih n (by omega)', 'ih (n / 2) (Nat.lt_succ_self n)'],
          answer: 0,
          hint: t('先读 step n 期望的命题，再证明对应下标严格小于 n + 1。', 'Read the premise of step n, then show that its index is strictly below n + 1.'),
        },
      ],
      proof: t(
        '强归纳提供所有更小下标的结论。取 n / 2 并用 omega 验证 n / 2 < n + 1，正好满足 step n 的前提。',
        'Strong induction supplies every smaller case. Specialize at n / 2 and let omega prove n / 2 < n + 1 to meet the premise of step n.',
      ),
    },
    {
      title: t('让导数穿过复合函数', 'Thread derivatives through a composition'),
      code: `example {f g : ℝ → ℝ} {x u v : ℝ}
    (hf : HasDerivAt f u x) (hg : HasDerivAt g v (f x)) :
    deriv (g ∘ f) x = u * v := by
  have h : HasDerivAt (g ∘ f) (v * u) x := ⟦1⟧
  exact ⟦2⟧`,
      steps: [
        {
          choices: ['hf.comp x hg', 'hg.comp x hf', 'hg.comp (f x) hf'],
          answer: 1,
          hint: t('外层导数在 f x 处给定，复合函数本身却在 x 处求导。', 'The outer derivative is at f x. At which point is the composite differentiated?'),
        },
        {
          choices: ['h.deriv.trans (mul_comm u v)', '(mul_comm v u).trans h.deriv', 'h.deriv.trans (mul_comm v u)'],
          answer: 2,
          hint: t('先取 h 中的导数等式，再把右端 v * u 交换为 u * v。', 'Extract the derivative equality from h, then commute v * u on its right side.'),
        },
      ],
      proof: t(
        '链式法则按外层、内层的顺序给出 v * u。h.deriv 把 HasDerivAt 转成等式，最后显式使用实数乘法交换律。',
        'The chain rule produces v * u in outer-to-inner order. Use h.deriv to extract an equation and commute the real factors explicitly.',
      ),
    },
    {
      title: t('商类型上的恒等映射', 'Prove identity on a quotient'),
      code: `example {α : Type} (s : Setoid α)
    (f : Quotient s → Quotient s)
    (h : ∀ a : α, f (Quotient.mk s a) = Quotient.mk s a) :
    f = id := by
  funext q
  refine ⟦1⟧
  intro a
  exact ⟦2⟧`,
      steps: [
        {
          choices: ['Quotient.inductionOn q ?_', 'Quotient.inductionOn (f q) ?_', 'Quotient.inductionOn₂ q q ?_'],
          answer: 0,
          hint: t('需要把目标里的 q 全部替换成同一个代表元构造的等价类。', 'Replace every occurrence of q by a class built from the same representative.'),
        },
        {
          choices: ['(h a).symm', 'h a', 'h (Quotient.mk s a)'],
          answer: 1,
          hint: t('归纳引入的 a 是底层类型的元素，目标右侧的 id 按定义展开。', 'The representative a has the original type. The identity on the right unfolds by definition.'),
        },
      ],
      proof: t(
        '函数外延性把目标降为逐点等式。商归纳把 q 换成任意代表元的等价类，这就能直接套用 h。',
        'Extensionality reduces the problem to a pointwise equation. Quotient induction replaces q by a class with an arbitrary representative, exactly the case covered by h.',
      ),
    },
    {
      title: t('让不等式穿过极限', 'Pass an inequality to a limit'),
      code: `open Filter Topology in
example {u v : ℕ → ℝ} {a b : ℝ}
    (hu : Tendsto u atTop (𝓝 a))
    (hv : Tendsto v atTop (𝓝 b))
    (h : ∀ n ≥ 7, u n ≤ v n) : a ≤ b := by
  have ev : ∀ᶠ n in atTop, u n ≤ v n := ⟦1⟧
  exact ⟦2⟧`,
      steps: [
        {
          choices: ['eventually_atTop.1 ⟨7, h⟩', 'eventually_atTop.2 ⟨7, h⟩', 'Eventually.of_forall (h 7)'],
          answer: 1,
          hint: t('atTop 上最终成立等价于存在一个阈值，超过它后性质一直成立。', 'Eventual truth at atTop is equivalent to holding from some threshold onward.'),
        },
        {
          choices: ['le_of_tendsto_of_tendsto hv hu ev', 'le_of_tendsto_of_tendsto hu hv ev', 'le_of_tendsto_of_tendsto hu hv h'],
          answer: 1,
          hint: t('把两个极限按目标顺序给出，最后一个参数是滤子上的最终关系。', 'Pass the two limits in goal order and the eventual relation as the last argument.'),
        },
      ],
      proof: t(
        '阈值 7 给出最终成立的不等式。实数的 ≤ 关系是闭的，因此两个收敛序列的极限仍保持这个次序。',
        'The threshold 7 witnesses eventual order. The order relation on the reals is closed, so it also holds at the two limits.',
      ),
    },
    {
      title: t('把不交性拉回原像', 'Pull disjointness back along a map'),
      code: `example {α β : Type} {s t : Set β} (f : α → β)
    (hd : Disjoint s t) : Disjoint (f ⁻¹' s) (f ⁻¹' t) := by
  refine Set.disjoint_left.mpr ?_
  intro x hs ht
  have hn : f x ∉ t := ⟦1⟧
  exact ⟦2⟧`,
      steps: [
        {
          choices: ['Set.disjoint_right.mp hd hs', 'Set.disjoint_left.mp hd ht', 'Set.disjoint_left.mp hd hs'],
          answer: 2,
          hint: t('把 hs 看作 f x ∈ s。要排除 t 中的成员，先传入哪一侧的证明？', 'View hs as membership of f x in s. Which membership should be supplied first to exclude t?'),
        },
        {
          choices: ['ht hn', 'hn hs', 'hn ht'],
          answer: 2,
          hint: t('ht 与 f x ∈ t 定义相等。否定是一个以 False 为值的函数。', 'ht is definitionally a proof of f x ∈ t. A negation is a function into False.'),
        },
      ],
      proof: t(
        '原像成员关系按定义就是像点的成员关系。disjoint_left 排除同一像点同时属于 s 和 t，所以无需假设 f 是单射。',
        'Membership in a preimage reduces to membership of the image point. Disjointness excludes that point from belonging to both sets, with no injectivity assumption.',
      ),
    },
    {
      title: t('把局部上界提升到上确界', 'Bound a supremum from above'),
      code: `example {ι α : Type} [CompleteLattice α]
    (f : ι → α) (g : ι → α) (h : ∀ i, f i ≤ g i) :
    (⨆ i, f i) ≤ ⨆ i, g i := by
  refine ⟦1⟧
  intro i
  exact (h i).trans (⟦2⟧)`,
      steps: [
        {
          choices: ['iSup_le ?_', 'le_iSup_of_le _ ?_', 'le_iInf ?_'],
          answer: 0,
          hint: t('左边是上确界，要逐项说明右边是它的上界。', 'The left side is a supremum. Show that the right side bounds every term.'),
        },
        {
          choices: ['le_iSup g i', 'le_iSup f i', 'iInf_le g i'],
          answer: 0,
          hint: t('传递性需要一个以 g i 为左端、以右侧上确界为右端的不等式。', 'Transitivity needs a bound starting at g i and ending at the supremum on the right.'),
        },
      ],
      proof: t(
        'iSup_le 将目标化为逐项上界。先用 h i，再用 le_iSup 将 g i 嵌入整个上确界。',
        'iSup_le reduces the goal to a family of upper bounds. Use h i and then le_iSup to place g i below the supremum.',
      ),
    },
    {
      title: t('平方根会丢掉哪个符号？', 'Which sign survives a square root?'),
      code: `example {x : ℝ} (h : x ≤ 0) : Real.sqrt (x ^ 2) + x = 0 := by
  rw [⟦1⟧, ⟦2⟧]
  exact neg_add_cancel x`,
      steps: [
        {
          choices: ['Real.sqrt_sq (neg_nonneg.mpr h)', 'Real.sqrt_sq_eq_abs', 'Real.sq_sqrt (neg_nonneg.mpr h)'],
          answer: 1,
          hint: t('先找一条对任意实数成立的等式。根号在平方外面。', 'Use an identity for an arbitrary real. The square root is outside the square.'),
        },
        {
          choices: ['abs_of_nonneg (neg_nonneg.mpr h)', 'abs_of_nonpos h', 'abs_neg x'],
          answer: 1,
          hint: t('h 确定的是 x 的符号。接下来需要把绝对值化为 −x。', 'Use the sign of x to simplify its absolute value to −x.'),
        },
      ],
      proof: t(
        '实数主平方根总是非负，√(x²) 先化成 |x|。由 x ≤ 0 得 |x| = −x，最后相加抵消。',
        'The principal square root is nonnegative, so √(x²) simplifies to |x|. Since x ≤ 0 this equals −x, which cancels x.',
      ),
    },
    {
      title: t('沿等价重排有限和', 'Reindex a finite sum by an equivalence'),
      code: `example {α β : Type} [Fintype α] [Fintype β]
    (e : α ≃ β) (f : β → ℤ) (g : α → ℤ)
    (h : ∀ x, g x = f (e x)) : (∑ x, g x) = ∑ y, f y := by
  calc
    _ = ∑ x, f (e x) := Finset.sum_congr rfl (⟦1⟧)
    _ = _ := ⟦2⟧`,
      steps: [
        {
          choices: ['fun x _ => (h x).symm', 'fun x _ => h (e x)', 'fun x _ => h x'],
          answer: 2,
          hint: t('sum_congr 的第二个参数依次接收下标和它属于求和范围的证明。', 'The second argument to sum_congr takes an index and a proof of membership in the summation domain.'),
        },
        {
          choices: ['e.sum_comp f', 'e.symm.sum_comp g', '(e.sum_comp f).symm'],
          answer: 0,
          hint: t('比较两侧求和下标的类型。左侧应在 α 上对 f ∘ e 求和。', 'Check the index types. The left sum is over α with summand f ∘ e.'),
        },
      ],
      proof: t(
        '先用逐项等式把 g 换成 f ∘ e。等价 e 恰好让 β 中每个元素出现一次，sum_comp 因而可以更换下标类型。',
        'Rewrite g pointwise as f ∘ e. The equivalence visits each element of β once, allowing sum_comp to change the index type.',
      ),
    },
    {
      title: t('转置为何颠倒乘法顺序？', 'Why does transpose reverse a product?'),
      code: `open Matrix in
example {n : Type} [Fintype n] (A B : Matrix n n ℝ)
    (hA : Aᵀ = A) (hB : Bᵀ = B) (h : Commute A B) :
    (A * B)ᵀ = A * B := by
  rw [⟦1⟧, hA, hB]
  exact ⟦2⟧`,
      steps: [
        {
          choices: ['Matrix.transpose_mul', '← Matrix.transpose_mul', 'Matrix.transpose_transpose'],
          answer: 0,
          hint: t('先打开最外层的转置，才能用上两个对称矩阵的等式。', 'Expand the outer transpose before using symmetry of the two matrices.'),
        },
        {
          choices: ['h.eq', 'mul_comm B A', 'h.eq.symm'],
          answer: 2,
          hint: t('一般矩阵乘法不能交换。比较 Commute A B 给出的等式与剩余目标。', 'Matrix multiplication need not commute. Compare the equation in Commute A B with the remaining goal.'),
        },
      ],
      proof: t(
        '转置把乘积改成 Bᵀ * Aᵀ。对称性给出 B * A，最后必须反向使用这两个矩阵特有的交换关系。',
        'Transposing gives Bᵀ * Aᵀ. Symmetry reduces this to B * A, and the reverse of the given commutation equation finishes the proof.',
      ),
    },
    {
      title: t('先证明可积，再拆积分', 'Prove integrability before splitting'),
      code: `open MeasureTheory in
example {X : Type} [MeasurableSpace X] {μ : Measure X}
    {f g : X → ℝ} (hf : Integrable f μ) (hg : Integrable g μ) :
    (∫ x, (f x + g x) - g x ∂μ) = ∫ x, f x ∂μ := by
  have hi : Integrable (fun x => f x + g x) μ := ⟦1⟧
  rw [⟦2⟧, integral_add hf hg, add_sub_cancel_right]`,
      steps: [
        {
          choices: ['hg.add hf', 'hf.sub hg', 'hf.add hg'],
          answer: 2,
          hint: t('加法可积性里的函数次序要与被积函数逐点匹配。', 'Match the order of the functions pointwise in the integrability statement.'),
        },
        {
          choices: ['integral_sub hf hg', 'integral_sub hg hi', 'integral_sub hi hg'],
          answer: 2,
          hint: t('先拆最外层的减法。被减数是整个和，需要它自己的可积性证明。', 'Split the outer subtraction first. The minuend is the entire sum and needs its own integrability proof.'),
        },
      ],
      proof: t(
        '先由两函数可积推出和可积。integral_sub 和 integral_add 依次把运算移到积分外，最后消去同一个积分项。',
        'Integrability of the summands gives integrability of their sum. Move subtraction and then addition outside the integral, and cancel the repeated term.',
      ),
    },
    {
      title: t('怎样用邻域击中稠密集？', 'Hit an open ball with a dense set'),
      code: `example {X : Type} [MetricSpace X] {s : Set X}
    (hs : Dense s) (x : X) {r : ℝ} (hr : 0 < r) :
    ∃ y ∈ s, y ∈ Metric.ball x r := by
  obtain ⟨y, hy, hxy⟩ := ⟦1⟧
  refine ⟨y, hy, Metric.mem_ball.mpr ?_⟩
  exact ⟦2⟧`,
      steps: [
        {
          choices: ['Metric.mem_closure_iff.mp (hs x) r hr', 'Metric.mem_closure_iff.mpr (hs x) r hr', 'Metric.mem_closure_iff.mp (hs x) r hr.le'],
          answer: 0,
          hint: t('稠密性给出 x ∈ closure s。把它展开为对每个正半径的断言。', 'Density gives x ∈ closure s. Unpack that as a statement for every positive radius.'),
        },
        {
          choices: ['(dist_comm y x).trans_lt hxy', 'hxy', '(dist_comm x y).trans_lt hxy'],
          answer: 0,
          hint: t('闭包判据与球成员判据把中心放在距离函数的不同位置。', 'The closure criterion and ball membership put the center in different arguments of dist.'),
        },
      ],
      proof: t(
        '闭包判据给出 dist x y < r，而要证明球成员，需要 dist y x < r。先用距离对称性，再接上严格不等式。',
        'The closure criterion supplies dist x y < r, whereas ball membership requires dist y x < r. Chain symmetry of distance with the strict inequality.',
      ),
    },
    {
      title: t('从秩与零化度取回维数', 'Read the dimension from rank–nullity'),
      code: `example {K V W : Type} [Field K] [AddCommGroup V]
    [AddCommGroup W] [Module K V] [Module K W]
    [FiniteDimensional K V] (f : V →ₗ[K] W)
    (hf : Function.Injective f) :
    Module.finrank K (LinearMap.range f) = Module.finrank K V := by
  have h := f.finrank_range_add_finrank_ker
  rw [⟦1⟧, ⟦2⟧, add_zero] at h
  exact h`,
      steps: [
        {
          choices: ['LinearMap.ker_eq_bot.mp hf', 'LinearMap.ker_eq_bot.mpr hf', 'LinearMap.range_eq_top.mpr hf'],
          answer: 1,
          hint: t('单射意味着核是零子模。要把这个子模等式作为重写规则。', 'Injectivity identifies the kernel with the bottom submodule. You need the resulting equality for rewriting.'),
        },
        {
          choices: ['finrank_top', 'finrank_range_of_inj hf', 'finrank_bot'],
          answer: 2,
          hint: t('核已被改写成 ⊥，现在需要化简它的维数。', 'The kernel has become ⊥. Simplify the dimension of that submodule.'),
        },
      ],
      proof: t(
        '秩与零化度之和等于定义域的维数。单射的核为零子模，它的维数为零，所以像与定义域等维。',
        'Rank plus nullity equals the dimension of the domain. An injective map has bottom kernel of dimension zero, leaving just the rank.',
      ),
    },
    {
      title: t('平方为零的元素属于素理想吗？', 'Does a square-zero element lie in a prime ideal?'),
      code: `example {R : Type} [CommRing R] {I : Ideal R}
    (hp : I.IsPrime) {x : R} (h : x ^ 2 = 0) : x ∈ I := by
  have hm : x * x ∈ I := by
    rw [← pow_two, h]
    exact I.zero_mem
  have cases' : x ∈ I ∨ x ∈ I := ⟦1⟧
  exact ⟦2⟧`,
      steps: [
        {
          choices: ['hp.mem_or_mem hm', 'hp.mem_or_mem h', 'I.mul_mem_left x hm'],
          answer: 0,
          hint: t('素性作用于乘积属于理想的证明。等式 h 和成员证明 hm 有什么区别？', 'Primality consumes membership of a product in the ideal. Compare the types of h and hm.'),
        },
        {
          choices: ['cases\'.resolve_left id', 'cases\'.elim id id', 'And.left cases\''],
          answer: 1,
          hint: t('两个分支各自都能给出目标。找一个能同时处理左右分支的消去子。', 'Either branch proves the goal directly. Find an eliminator that handles both branches.'),
        },
      ],
      proof: t(
        '先把 x² = 0 转成乘积属于 I。素性说明至少有一个因子在 I 中，而两个因子都是 x，因此两个分支都由恒等函数解决。',
        'Turn x² = 0 into membership of the product. Primality puts one factor in I. Both factors are x, so the identity function handles either branch.',
      ),
    },
    {
      title: t('用满射构造不动点', 'Construct a fixed point from a surjection'),
      code: `example {α β : Type} (f : α → α → β)
    (hs : Function.Surjective f) (g : β → β) :
    ∃ y, g y = y := by
  obtain ⟨a, ha⟩ := hs (fun x => g (f x x))
  refine ⟨⟦1⟧, ?_⟩
  exact ⟦2⟧`,
      steps: [
        {
          choices: ['g (f a a)', 'f a', 'f a a'],
          answer: 2,
          hint: t('ha 给出 f a = fun x => g (f x x)。尝试将 a 代入自身。', 'The equation is f a = fun x => g (f x x). Try applying the index a to itself.'),
        },
        {
          choices: ['congrFun ha a', '(congrFun ha a).symm', 'congrArg g (congrFun ha a)'],
          answer: 1,
          hint: t('把函数等式在 a 处求值，检查所得等式与目标的方向。', 'Evaluate the function equality at a and compare the result with the goal.'),
        },
      ],
      proof: t(
        '满射给出代表对角函数的 a。把 ha 作用到 a 得 f a a = g (f a a)，反向读正是不动点等式。',
        'Surjectivity supplies a representing index a for the diagonal function. Evaluating ha at a gives f a a = g (f a a). Reverse it to obtain the fixed-point equation.',
      ),
    },
  ];
}
