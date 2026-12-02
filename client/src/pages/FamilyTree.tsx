// [GSA-FAM-F-PG: Family Tree Visualizer & Hierarchy Page Component]
import React, { useState } from 'react';
import { Users, Plus, ChevronLeft } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { FamilyMember } from '../types/family';
import { useFamilyTree } from '../hooks/useFamilyTree';
import { FamilyNode } from '../components/FamilyTree/FamilyNode';
import { AddMemberModal } from '../components/FamilyTree/AddMemberModal';
import { EditMemberModal } from '../components/FamilyTree/EditMemberModal';
import { AddBiodataModal, BiodataPrefill } from '../components/matrimony/AddBiodataModal';
import { formatGotra } from '../data/locationGotraData';

export const FamilyTree: React.FC = () => {
  // [GSA-FAM-F-PG-01: Hooks & Modal State]
  const { language } = useLanguage();
  const { user } = useAuth();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<FamilyMember | null>(null);
  const [biodataPrefill, setBiodataPrefill] = useState<BiodataPrefill | null>(null);

  const {
    members,
    isLoading,
    focusId,
    mukhiyaId,
    mukhiyaGotra,
    mukhiyaVillage,
    canGoBack,
    viewData,
    genStats,
    handleAddMember,
    handleUpdateMember,
    handleDeleteMember,
    navigateToNode,
    goBack,
    resetToSelf,
  } = useFamilyTree(user);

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
        },
        {
          key: 'children',
          gen: (genStats.levels[viewData.focusNode.id] || 1) + 1,
          hi: 'संतान',
          en: 'Children',
          nodes: viewData.children,
        },
      ].filter((band) => band.nodes.length > 0)
    : [];

  return (
    <div className="relative min-h-[calc(100vh-140px)] pb-32 max-w-4xl mx-auto flex flex-col justify-between">
      {/* [GSA-FAM-F-PG-02: Top Header Control Bar] */}
      <div className="flex items-center justify-between py-2.5 mb-2 sticky top-0 z-20 backdrop-blur-md bg-white/40 rounded-2xl px-3 border border-white/60 shadow-sm">
        <div className="flex items-center gap-2 min-w-0">
          {canGoBack && (
            <button
              onClick={goBack}
              className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors flex items-center gap-1 text-xs font-bold shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
              {language === 'hi' ? 'पीछे' : 'Back'}
            </button>
          )}
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-slate-900 truncate leading-snug pt-0.5">
              {language === 'hi' ? 'पारिवारिक वंशावली' : 'Family Tree'}
            </h2>
            {!isTreeEmpty && (
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-amber-800 bg-amber-50/90 px-2 py-0.5 rounded-full border border-amber-200/80 mt-0.5">
                🌳 {genStats.totalGenerations} {language === 'hi' ? 'पीढ़ियाँ' : 'Gen'} • {genStats.totalMembers} {language === 'hi' ? 'सदस्य' : 'Members'}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="text-xs font-black text-slate-950 bg-gradient-to-tr from-amber-400 via-amber-300 to-amber-200 hover:from-amber-500 hover:to-amber-400 px-3 py-1.5 rounded-xl transition-all border border-amber-300 shadow-xs flex items-center gap-1 active:scale-95"
            title={language === 'hi' ? 'परिवार का सदस्य जोड़ें' : 'Add Family Member'}
          >
            <Plus className="w-3.5 h-3.5 stroke-[3]" />
            <span>{language === 'hi' ? 'सदस्य जोड़ें' : 'Add Member'}</span>
          </button>

          <button
            onClick={resetToSelf}
            className="text-xs font-bold text-amber-800 bg-amber-100/80 hover:bg-amber-200 px-2.5 py-1.5 rounded-xl transition-all border border-amber-200 flex items-center gap-1"
          >
            <span>🎯</span>
            <span className="hidden sm:inline">{language === 'hi' ? 'मुख्य केंद्र' : 'Reset View'}</span>
          </button>
        </div>
      </div>

      {/* [GSA-FAM-F-PG-03: Generational Lineage View] */}
      {isTreeEmpty || !viewData ? (
        <div className="flex flex-col items-center justify-center py-20 text-center px-4 ios-glass-card m-4">
          <div className="w-16 h-16 bg-amber-50 text-amber-500 rounded-full flex items-center justify-center mb-4 border border-amber-200">
            <Users className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-black text-slate-900 mb-1">
            {language === 'hi' ? 'आपका फैमिली ट्री खाली है' : 'Your Family Tree is Empty'}
          </h3>
          <p className="text-sm text-slate-500 font-medium max-w-xs mx-auto">
            {language === 'hi'
              ? 'ऊपर दिए गए (+) बटन पर क्लिक करके अपने परिवार का पहला सदस्य जोड़ें।'
              : 'Click the Add Member button above to add the first member of your family.'}
          </p>
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center gap-5 py-4">
          {genBands.map((band, idx) => (
            <div key={band.key} className="flex flex-col items-center w-full">
              {idx > 0 && <div className="w-0.5 h-6 bg-slate-300 mb-3" />}
              <span
                className={`text-[10px] uppercase tracking-wider font-extrabold mb-2 px-2.5 py-0.5 rounded-full border ${
                  band.isFocus
                    ? 'text-amber-700 bg-amber-50 border-amber-200'
                    : 'text-slate-600 bg-white/80 border-slate-200 shadow-2xs'
                }`}
              >
                {language === 'hi'
                  ? `पीढ़ी ${band.gen} • ${band.hi} (${band.nodes.length})`
                  : `Gen ${band.gen} • ${band.en} (${band.nodes.length})`}
              </span>
              <div
                className={
                  band.isFocus
                    ? 'flex items-center gap-4 p-3.5 sm:p-4 bg-amber-500/10 rounded-3xl border border-amber-400/30 backdrop-blur-sm'
                    : 'flex flex-wrap items-center justify-center gap-4 max-w-full'
                }
              >
                {band.nodes.map((node) => {
                  const isCurrentFocus = Boolean(band.isFocus && node.id === viewData.focusNode.id);
                  return (
                    <FamilyNode
                      key={node.id}
                      node={node}
                      isFocus={isCurrentFocus}
                      isClickable={!isCurrentFocus}
                      onClick={isCurrentFocus ? undefined : navigateToNode}
                      onEdit={setEditingMember}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* [GSA-FAM-F-PG-04: Add, Edit & Auto-Filled Matrimony Biodata Modals] */}
      <AddMemberModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        focusContext={{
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
        focusId={focusId}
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
          onUpdate={(updated, openBiodata, cascadeIds) => {
            handleUpdateMember(updated, cascadeIds);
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
