// [GSA-FAM-F-PG: Family Tree Visualizer & Hierarchy Page Component]
import React, { useEffect, useRef, useState } from 'react';
import { Users, Plus, ChevronLeft, ChevronRight, ChevronDown, ChevronUp } from 'lucide-react';
import { getMemberAvatar } from '../utils/avatarHelper';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { FamilyMember } from '../types/family';
import { useFamilyTree } from '../hooks/useFamilyTree';
import { FamilyNode } from '../components/FamilyTree/FamilyNode';
import { AddMemberModal } from '../components/FamilyTree/AddMemberModal';
import { EditMemberModal } from '../components/FamilyTree/EditMemberModal';
import { AddBiodataModal, BiodataPrefill } from '../components/matrimony/AddBiodataModal';
import { formatGotra } from '../data/locationGotraData';

interface FamilyTreeProps {
  targetMember?: { id: string; name: string } | null;
  onBackToAdmin?: () => void;
}

const HIDE_SCROLLBAR = '[&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]';

const ScrollableGenGroup: React.FC<{
  gen: number;
  hiLabel: string;
  enLabel: string;
  count: number;
  siblings?: FamilyMember[];
  showSiblings?: boolean;
  onToggleSiblings?: () => void;
  siblingCards?: React.ReactNode;
  language: string;
  highlight?: boolean;
  children: React.ReactNode;
  innerClassName?: string;
}> = ({
  gen, hiLabel, enLabel, count, siblings = [], showSiblings = false, onToggleSiblings, siblingCards,
  language, highlight = false, children, innerClassName = 'px-2',
}) => {
  const rowRef = useRef<HTMLDivElement>(null);
  const siblingsSectionRef = useRef<HTMLDivElement>(null);
  const showScrollHint = count >= 3;
  const scrollRow = (dir: -1 | 1) => rowRef.current?.scrollBy({ left: dir * 200, behavior: 'smooth' });

  useEffect(() => {
    if (!showSiblings) return;
    const timer = setTimeout(() => {
      siblingsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 60);
    return () => clearTimeout(timer);
  }, [showSiblings]);

  return (
    <div className="flex flex-col items-center w-full">
      <div className="flex items-center justify-center gap-1.5 mb-2 flex-nowrap whitespace-nowrap px-2 max-w-full overflow-x-auto">
        <span
          className={`text-[10px] uppercase tracking-wider font-extrabold px-2.5 py-0.5 rounded-full border shrink-0 ${
            highlight
              ? 'text-amber-700 bg-amber-50 border-amber-200'
              : 'text-slate-600 bg-white/80 border-slate-200 shadow-2xs'
          }`}
        >
          {language === 'hi' ? `पीढ़ी ${gen} • ${hiLabel} (${count})` : `Gen ${gen} • ${enLabel} (${count})`}
        </span>
        {siblings.length > 0 && onToggleSiblings && (
          <button
            type="button"
            onClick={onToggleSiblings}
            className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 border text-[10px] font-extrabold transition-all shrink-0 shadow-2xs ${
              showSiblings
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white/95 text-slate-700 border-slate-200 hover:border-amber-300'
            }`}
          >
            <span className="flex items-center">
              {siblings.slice(0, 3).map((s) => (
                <img
                  key={s.id}
                  src={getMemberAvatar(s.avatarUrl, s.gender, s.roleHi)}
                  alt={s.nameEn}
                  className="w-4 h-4 rounded-full object-cover border border-white -ml-1 first:ml-0"
                />
              ))}
            </span>
            <span>{language === 'hi' ? `भाई-बहन (${siblings.length})` : `Siblings (${siblings.length})`}</span>
            {showSiblings ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        )}
        {showScrollHint && (
          <div className="inline-flex items-center gap-0.5 bg-white/95 border border-slate-200 rounded-full px-1 py-0.5 shadow-2xs shrink-0">
            <button type="button" onClick={() => scrollRow(-1)} className="p-0.5 rounded-full hover:bg-slate-100 text-slate-600" aria-label="Scroll left">
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="text-[9.5px] font-extrabold text-slate-600 px-1">{language === 'hi' ? 'स्वाइप' : 'Swipe'}</span>
            <button type="button" onClick={() => scrollRow(1)} className="p-0.5 rounded-full hover:bg-slate-100 text-slate-600" aria-label="Scroll right">
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
      <div ref={rowRef} className={`w-full overflow-x-auto scroll-smooth snap-x snap-mandatory py-1 ${HIDE_SCROLLBAR}`}>
        <div className={`w-max mx-auto flex flex-nowrap items-stretch gap-3 ${innerClassName}`}>
          {children}
        </div>
      </div>
      {showSiblings && siblingCards && (
        <div ref={siblingsSectionRef} className="w-full flex flex-col items-center mt-2.5 pb-4 scroll-mb-28">
          <span className="text-[10px] uppercase tracking-wider font-extrabold text-slate-500 mb-1.5">
            {language === 'hi'
              ? `पीढ़ी ${gen} • भाई-बहन (${siblings.length})${siblings.length >= 3 ? ' • दाएँ स्वाइप →' : ''}`
              : `Gen ${gen} • Siblings (${siblings.length})${siblings.length >= 3 ? ' • Swipe →' : ''}`}
          </span>
          <div className={`w-full overflow-x-auto scroll-smooth snap-x snap-mandatory py-1 ${HIDE_SCROLLBAR}`}>
            <div className="w-max mx-auto flex flex-nowrap items-stretch gap-3 p-2.5 bg-slate-50/90 rounded-2xl border border-dashed border-slate-300 shadow-2xs">
              {siblingCards}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const FamilyTree: React.FC<FamilyTreeProps> = ({ targetMember, onBackToAdmin: _onBackToAdmin }) => {
  // [GSA-FAM-F-PG-01: Hooks & Modal State]
  const { language } = useLanguage();
  const { user } = useAuth();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [showSiblings, setShowSiblings] = useState(false);
  const [editingMember, setEditingMember] = useState<FamilyMember | null>(null);
  const [biodataPrefill, setBiodataPrefill] = useState<BiodataPrefill | null>(null);

  const {
    members,
    isLoading,
    focusId,
    mukhiyaId,
    mukhiyaGotra,
    mukhiyaVillage,
    canManageFocus,
    canEditNode,
    canGoBack,
    viewData,
    genStats,
    handleAddMember,
    handleLinkSpouse,
    handleUnlinkSpouse,
    handleLinkRelation,
    handleUpdateMember,
    handleDeleteMember,
    refreshTree,
    navigateToNode,
    goBack,
    resetToSelf,
  } = useFamilyTree(user, targetMember?.id);

  useEffect(() => {
    setShowSiblings(false);
  }, [focusId]);

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-20">
        <div className="animate-spin w-8 h-8 border-4 border-amber-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  const openBiodataForMember = (member: FamilyMember, rel?: string) => {
    const pNode = member.parentId ? members.find((m) => m.id === member.parentId) : null;
    const pSpouse = pNode
      ? members.find((m) => m.id === pNode.spouseId || m.spouseId === pNode.id)
      : null;
    const couple =
      pNode || pSpouse
        ? [pNode, pSpouse]
        : rel && ['son', 'daughter'].includes(rel)
          ? [viewData?.focusNode, viewData?.focusSpouse]
          : rel && ['brother', 'sister'].includes(rel)
            ? [viewData?.parentNode, viewData?.parentSpouse]
            : [];

    const momNode = couple.find((n) => n?.gender === 'F');
    const childGotra = member.gotra || viewData?.focusNode.gotra || user?.gotra || 'भाटी';
    const momGotraHi = momNode?.gotra ? formatGotra(momNode.gotra, 'hi') : '';
    const nanihalGotra = momGotraHi && momGotraHi !== formatGotra(childGotra, 'hi') ? momGotraHi : '';

    setBiodataPrefill({
      memberId: member.id,
      name: member.nameHi || member.nameEn,
      gender: member.gender === 'F' ? 'female' : 'male',
      dob: member.dob || '',
      age: member.age ? String(member.age) : '24',
      gotra: childGotra,
      nanihal: nanihalGotra,
      fatherName: member.fatherName || couple.find((n) => n?.gender === 'M')?.nameHi || '',
      motherName: momNode?.nameHi || '',
      city: member.district || viewData?.focusNode.district || '',
      village: member.village || viewData?.focusNode.village || '',
      phone: member.phone || user?.mobile || '',
      status: member.statusEn === 'Unmarried' ? 'Never Married' : member.statusEn || 'Never Married',
      photo: member.avatarUrl?.startsWith('data:') ? member.avatarUrl : '',
    });
  };

  const isTreeEmpty = !viewData || members.length === 0;
  const genBands = viewData
    ? [
        {
          key: 'grandparents',
          gen: viewData.grandparentNode ? genStats.levels[viewData.grandparentNode.id] || 1 : 1,
          hi: 'दादा-दादी',
          en: 'Grandparents',
          nodes: [viewData.grandparentNode, viewData.grandparentSpouse].filter(Boolean) as FamilyMember[],
        },
        {
          key: 'parents',
          gen: viewData.parentNode ? genStats.levels[viewData.parentNode.id] || 1 : 1,
          hi: 'माता-पिता',
          en: 'Parents',
          nodes: [viewData.parentNode, viewData.parentSpouse].filter(Boolean) as FamilyMember[],
        },
        {
          key: 'focus',
          gen: genStats.levels[viewData.focusNode.id] || 1,
          hi: 'वर्तमान केंद्र',
          en: 'Current Focus',
          isFocus: true,
          nodes: [viewData.focusNode, viewData.focusSpouse].filter(Boolean) as FamilyMember[],
          siblings: viewData.siblings || [],
        },
        {
          key: 'children',
          gen: (genStats.levels[viewData.focusNode.id] || 1) + 1,
          hi: 'संतान',
          en: 'Children',
          nodes: viewData.children,
        },
      ].filter((band) => band.nodes.length > 0 && !(showSiblings && (viewData.siblings?.length ?? 0) > 0 && band.key === 'children'))
    : [];

  return (
    <div className="relative min-h-[calc(100vh-140px)] pb-36 max-w-4xl mx-auto flex flex-col justify-between">
      {/* [GSA-FAM-F-PG-02: Unified Compact Control Header] */}
      <div className="flex items-center justify-between py-2 px-2.5 sm:px-3 mb-2 backdrop-blur-md bg-white/75 rounded-2xl border border-slate-200/70 shadow-xs gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {canGoBack && (
            <button
              onClick={goBack}
              className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors flex items-center gap-1 text-xs font-bold shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
              <span className="hidden sm:inline">{language === 'hi' ? 'पीछे' : 'Back'}</span>
            </button>
          )}
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate leading-tight">
              {targetMember
                ? (language === 'hi' ? `🛡️ "${targetMember.name.trim()}" की वंशावली` : `🛡️ ${targetMember.name.trim()} Tree`)
                : (language === 'hi' ? 'पारिवारिक वंशावली' : 'Family Tree')}
            </h2>
            {!isTreeEmpty && (
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-amber-800 bg-amber-50/90 px-2 py-0.5 rounded-full border border-amber-200/80 mt-0.5">
                🌳 {genStats.totalGenerations} {language === 'hi' ? 'पीढ़ियाँ' : 'Gen'} • {genStats.totalMembers} {language === 'hi' ? 'सदस्य' : 'Members'}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {canManageFocus ? (
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="text-xs font-black text-slate-950 bg-gradient-to-tr from-amber-400 via-amber-300 to-amber-200 hover:from-amber-500 hover:to-amber-400 px-2.5 sm:px-3 py-1.5 rounded-xl transition-all border border-amber-300 shadow-xs flex items-center gap-1 active:scale-95"
              title={language === 'hi' ? 'परिवार का सदस्य जोड़ें' : 'Add Family Member'}
            >
              <Plus className="w-3.5 h-3.5 stroke-[3]" />
              <span>{language === 'hi' ? 'सदस्य जोड़ें' : 'Add Member'}</span>
            </button>
          ) : (
            <span className="text-[11px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-1 rounded-xl">
              {language === 'hi' ? '🔒 केवल देखने हेतु' : '🔒 Read-Only'}
            </span>
          )}

          {!isTreeEmpty && (
            <button
              onClick={resetToSelf}
              className="text-xs font-bold text-amber-800 bg-amber-100/80 hover:bg-amber-200 px-2 py-1.5 rounded-xl transition-all border border-amber-200 flex items-center gap-1"
              title={language === 'hi' ? 'मुख्य केंद्र' : 'Reset View'}
            >
              <span>🎯</span>
              <span className="hidden sm:inline">{language === 'hi' ? 'मुख्य केंद्र' : 'Reset View'}</span>
            </button>
          )}
        </div>
      </div>

      {/* [GSA-FAM-F-PG-03: Generational Lineage View] */}
      {isTreeEmpty || !viewData ? (
        <div className="flex flex-col items-center justify-center py-16 text-center px-4 ios-glass-card m-4 space-y-3">
          <div className="w-16 h-16 bg-amber-50 text-amber-500 rounded-full flex items-center justify-center border border-amber-200">
            <Users className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-black text-slate-900">
            {language === 'hi' ? 'आपकी स्वयं की वंशावली अभी खाली है' : 'Your Family Tree is Empty'}
          </h3>
          <p className="text-sm text-slate-500 font-medium max-w-xs mx-auto">
            {language === 'hi'
              ? 'यहाँ केवल आपकी अपनी वंशावली दिखाई जाएगी। शुरू करने के लिए नीचे बटन दबाकर स्वयं को जोड़ें।'
              : 'Only your own family tree is shown here. Click below to add yourself and start your tree.'}
          </p>
          {canManageFocus && (
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="mt-1 px-4 py-2.5 rounded-2xl text-xs font-black text-slate-950 bg-gradient-to-tr from-amber-400 via-amber-300 to-amber-200 border border-amber-300 shadow-sm flex items-center gap-1.5 active:scale-95"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>{language === 'hi' ? 'स्वयं को जोड़कर वंशावली शुरू करें' : 'Add Yourself to Start Tree'}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center gap-5 py-4">
          {genBands.map((band, idx) => {
            const renderNodeList = (list: FamilyMember[], markFocus = false) =>
              list.map((node) => {
                const isCurrentFocus = Boolean(markFocus && node.id === viewData.focusNode.id);
                return (
                  <FamilyNode
                    key={node.id}
                    node={node}
                    isFocus={isCurrentFocus}
                    isClickable={!isCurrentFocus}
                    onClick={isCurrentFocus ? undefined : navigateToNode}
                    onEdit={canEditNode(node.id) ? setEditingMember : undefined}
                  />
                );
              });

            const sibList = band.isFocus ? band.siblings || [] : [];

            return (
              <div key={band.key} className="flex flex-col items-center w-full">
                {idx > 0 && <div className="w-0.5 h-6 bg-slate-300 mb-3" />}
                <ScrollableGenGroup
                  gen={band.gen}
                  hiLabel={band.hi}
                  enLabel={band.en}
                  count={band.nodes.length}
                  siblings={sibList}
                  showSiblings={showSiblings}
                  onToggleSiblings={() => setShowSiblings((s) => !s)}
                  siblingCards={sibList.length > 0 ? renderNodeList(sibList, false) : undefined}
                  language={language}
                  highlight={Boolean(band.isFocus)}
                  innerClassName={
                    band.isFocus
                      ? 'p-3.5 sm:p-4 bg-amber-500/10 rounded-3xl border border-amber-400/30 backdrop-blur-sm'
                      : 'px-2'
                  }
                >
                  {renderNodeList(band.nodes, Boolean(band.isFocus))}
                </ScrollableGenGroup>
              </div>
            );
          })}
        </div>
      )}

      {/* [GSA-FAM-F-PG-04: Add, Edit & Auto-Filled Matrimony Biodata Modals] */}
      <AddMemberModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        focusContext={{
          focusName: (viewData?.focusNode.nameHi || viewData?.focusNode.nameEn || targetMember?.name || '').trim(),
          focusFatherName:
            [viewData?.parentNode, viewData?.parentSpouse].find((n) => n?.gender === 'M')?.nameHi ||
            viewData?.parentNode?.nameHi ||
            viewData?.focusNode.fatherName ||
            '',
          focusFatherGotra:
            [viewData?.parentNode, viewData?.parentSpouse].find((n) => n?.gender === 'M')?.gotra ||
            viewData?.parentNode?.gotra ||
            '',
          focusFatherVillage:
            [viewData?.parentNode, viewData?.parentSpouse].find((n) => n?.gender === 'M')?.village ||
            viewData?.parentNode?.village ||
            '',
          hasParentNode: Boolean(viewData?.parentNode),
          hasFatherNode: Boolean([viewData?.parentNode, viewData?.parentSpouse].some((n) => n?.gender === 'M')),
          hasMotherNode: Boolean([viewData?.parentNode, viewData?.parentSpouse].some((n) => n?.gender === 'F')),
          focusMaleName:
            [viewData?.focusNode, viewData?.focusSpouse].find((n) => n?.gender === 'M')?.nameHi || '',
          focusGender: viewData?.focusNode.gender,
          focusGotra: viewData?.focusNode.gotra,
          focusSpouseGotra: viewData?.focusSpouse?.gotra,
          focusVillage: viewData?.focusNode.village,
          focusSpouseVillage: viewData?.focusSpouse?.village,
        }}
        onAdd={async (member, rel, openBiodata) => {
          setIsAddModalOpen(false);
          const saved = await handleAddMember(member, rel);
          if (openBiodata) {
            openBiodataForMember({ ...member, id: saved?.id || member.id }, rel);
          }
        }}
        onLinkExistingSpouse={async (partner, mStatus) => {
          await handleLinkSpouse(focusId, partner.id, mStatus);
        }}
        onLinkExistingRelation={async (target, rel, commonFatherName) => {
          await handleLinkRelation(focusId, target.id, rel, commonFatherName);
        }}
        allMembers={members}
        focusId={focusId}
        isFirstMember={!targetMember && !viewData}
        defaultName={user?.name || ''}
        defaultPhone={user?.mobile || ''}
      />

      <AddBiodataModal
        isOpen={Boolean(biodataPrefill)}
        onClose={() => setBiodataPrefill(null)}
        onSuccess={() => setBiodataPrefill(null)}
        defaultGotra={user?.gotra || 'भाटी'}
        initialPrefill={biodataPrefill}
      />

      {editingMember && (
        <EditMemberModal
          isOpen={Boolean(editingMember)}
          onClose={() => setEditingMember(null)}
          member={editingMember}
          isMukhiya={editingMember.id === mukhiyaId}
          mukhiyaGotra={mukhiyaGotra}
          mukhiyaVillage={mukhiyaVillage}
          allMembers={members}
          focusMemberId={focusId}
          onLinkPartner={handleLinkSpouse}
          onUnlinkPartner={handleUnlinkSpouse}
          onRefreshTree={refreshTree}
          onRelinkRelation={handleLinkRelation}
          onUpdate={(updated, openBiodata, cascadeIds, skipLocalMerge) => {
            if (!skipLocalMerge) handleUpdateMember(updated, cascadeIds);
            setEditingMember(null);
            if (openBiodata) {
              openBiodataForMember(updated);
            }
          }}
          onDelete={(id) => {
            handleDeleteMember(id);
            setEditingMember(null);
          }}
        />
      )}
    </div>
  );
};
