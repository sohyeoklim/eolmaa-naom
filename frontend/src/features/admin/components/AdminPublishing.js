import React,{useState} from 'react';
import {Text,View} from 'react-native';
import {Button,s} from '../../../shared/components/workspace-ui';
import {Body,Row} from '../../../shared/components/service-ui';
import {confirm} from '../../../shared/utils/workspace';
import {Field,LongField,Toggle} from './AdminFields';
const {documentLabels,fillLegalTemplate,unresolvedLegalFields}=require('../utils/admin-forms');
const emptyArticle=()=>({type:'notice',title:'',body:'',category:'서비스',order:0,pinned:false,published:false});
const emptyDocument=()=>({type:'terms',version:'',title:'',body:'',effectiveAt:'',required:true,reconfirm:false,published:false});

export function ArticleEditor({rows,busy,mutate,guard,onDirty}){
 const [id,setId]=useState(null),[draft,setDraft]=useState(emptyArticle),[error,setError]=useState('');
 const edit=(key,value)=>{setDraft(current=>({...current,[key]:value}));setError('');onDirty();};
 const open=article=>guard(()=>{setId(article?.id||null);setError('');setDraft(article?{type:article.articleType,title:article.title,body:article.body,category:article.category,order:article.sortOrder,pinned:!!article.pinned,published:!!article.published}:emptyArticle());});
 const save=()=>{
  if(!draft.title.trim()||!draft.body.trim()||!draft.category.trim())return setError('제목·분류·본문을 입력해 주세요.');
  if(!Number.isSafeInteger(Number(draft.order)))return setError('노출 순서는 정수로 입력해 주세요.');
  const run=()=>mutate(`/api/service/admin/articles${id?'/'+id:''}`,{...draft,order:Number(draft.order)},'게시글을 저장했어요.',result=>setId(result.id));
  if(draft.published)confirm('게시글을 공개할까요?','회원에게 이 내용이 표시돼요. 공지사항은 알림 설정에 따라 공지 알림도 등록돼요.',run);else run();
 };
 return <><View style={s.card}><Button secondary disabled={busy} onPress={()=>open(null)}>새 게시글</Button>{!rows.length&&<Body>게시글이 없어요.</Body>}{rows.map(row=><Row key={row.id} title={`${row.published?'공개':'비공개'} · ${row.title}`} detail={row.articleType==='faq'?'FAQ':'공지사항'} onPress={()=>open(row)}/>)}</View>
  <View style={s.card}><Text style={s.section}>{id?'게시글 수정':'게시글 등록'}</Text><View style={s.chips}>{['notice','faq'].map(type=><Button key={type} secondary disabled={busy} onPress={()=>edit('type',type)}>{draft.type===type?'✓ ':''}{type==='notice'?'공지사항':'FAQ'}</Button>)}</View>
   <Field disabled={busy} label="제목" value={draft.title} onChangeText={value=>edit('title',value)}/><Field disabled={busy} label="분류" value={draft.category} onChangeText={value=>edit('category',value)}/><LongField title="본문" value={draft.body} onChange={value=>edit('body',value)} disabled={busy}/><Field disabled={busy} label="노출 순서" value={draft.order} onChangeText={value=>edit('order',value)}/>
   <Toggle title="중요 공지" value={draft.pinned} onChange={value=>edit('pinned',value)} disabled={busy}/><Toggle title="공개" value={draft.published} onChange={value=>edit('published',value)} disabled={busy}/>
   {!!error&&<Text accessibilityRole="alert" style={s.warning}>{error}</Text>}<Button busy={busy} onPress={save}>저장</Button>
   {id&&<Button danger disabled={busy} onPress={()=>confirm('게시글을 삭제할까요?','앱에서 이 게시글을 더 이상 조회할 수 없어요.',()=>mutate(`/api/service/admin/articles/${id}/delete`,{},'게시글을 삭제했어요.',()=>{setId(null);setDraft(emptyArticle());}))}>게시글 삭제</Button>}
  </View></>;
}

export function LegalEditor({rows,operator,busy,mutate,guard,onDirty}){
 const [id,setId]=useState(null),[draft,setDraft]=useState(emptyDocument),[error,setError]=useState(''),[sourcePublished,setSourcePublished]=useState(false);
 const edit=(key,value)=>{setDraft(current=>({...current,[key]:value}));setError('');onDirty();};
 const open=row=>guard(()=>{setError('');setSourcePublished(!!row?.published);setId(row&&!row.published?row.id:null);setDraft(row?{type:row.documentType,version:row.published?'':row.version,title:row.title,body:row.body,effectiveAt:row.published?'':row.effectiveAt?new Date(row.effectiveAt).toISOString():'',required:!!row.consentRequired,reconfirm:!!row.reconfirm,published:false}:emptyDocument());});
 const save=()=>{
  if(!draft.version.trim()||!draft.title.trim()||!draft.body.trim())return setError('문서 버전·제목·본문을 입력해 주세요.');
  if(draft.effectiveAt&&!/T.*(?:Z|[+-]\d\d:\d\d)$/.test(draft.effectiveAt))return setError('시행일은 시간대를 포함해 입력해 주세요. 예: 2027-01-01T00:00:00+09:00');
  if(draft.published&&(!draft.effectiveAt||unresolvedLegalFields(draft.body).length))return setError('게시하려면 시행일과 본문의 미확정 항목을 모두 채워 주세요.');
  const run=()=>mutate(`/api/service/admin/legal${id?'/'+id:''}`,draft,draft.published?'문서를 게시했어요.':'문서를 게시 대기로 저장했어요.',result=>{if(draft.published){setId(null);setDraft(emptyDocument());setSourcePublished(false);}else setId(result.id);});
  if(draft.published)confirm('이 문서를 게시할까요?','게시한 본문은 수정할 수 없어요. 시행일부터 적용되며, 개정은 새 버전으로 등록해야 해요. 내용·운영 정보·시행일을 확인해 주세요.',run);else run();
 };
 const unresolved=unresolvedLegalFields(draft.body);
 return <><View style={s.card}><Body>게시된 문서는 보존합니다. 새 내용은 게시 대기 문서를 수정하거나 새 버전으로 등록해 주세요.</Body><Button secondary disabled={busy} onPress={()=>open(null)}>새 문서 버전</Button>
  {rows.map(row=><Row key={row.id} title={`${row.published?'게시됨':'게시 대기'} · ${row.title}`} detail={row.version} onPress={()=>open(row)}/>)}</View>
  <View style={s.card}><Text style={s.section}>{id?'게시 대기 문서 수정':'새 문서 등록'}</Text>{sourcePublished&&<Body>게시된 문서에서 내용을 복사했어요. 원본은 유지하며 새 버전과 시행일을 입력해야 합니다.</Body>}
   <View style={s.chips}>{Object.entries(documentLabels).map(([type,label])=><Button key={type} secondary disabled={busy} onPress={()=>edit('type',type)}>{draft.type===type?'✓ ':''}{label}</Button>)}</View>
   <Field disabled={busy} label="문서 버전" value={draft.version} onChangeText={value=>edit('version',value)}/><Field disabled={busy} label="제목" value={draft.title} onChangeText={value=>edit('title',value)}/><Field disabled={busy} label="시행일 (미정이면 비워서 저장)" value={draft.effectiveAt} onChangeText={value=>edit('effectiveAt',value)} placeholder="2027-01-01T00:00:00+09:00"/>
   <Button secondary disabled={busy||!operator} onPress={()=>edit('body',fillLegalTemplate(draft.body,operator||{},draft.effectiveAt))}>확정한 운영 정보로 본문 채우기</Button>
   {!!unresolved.length&&<Body>게시 전 작성할 항목: {unresolved.join(', ')}</Body>}
   <LongField title="게시할 본문" value={draft.body} onChange={value=>edit('body',value)} disabled={busy}/><Body>위 본문이 실제 게시 내용입니다. 채워넣기 후에도 사실관계와 문장 연결을 확인해 주세요.</Body>
   <Toggle title="가입 필수 동의" value={draft.required} onChange={value=>edit('required',value)} disabled={busy}/><Toggle title="개정 재동의 요청" value={draft.reconfirm} onChange={value=>edit('reconfirm',value)} disabled={busy}/><Toggle title="게시" value={draft.published} onChange={value=>edit('published',value)} disabled={busy}/>
   {!!error&&<Text accessibilityRole="alert" style={s.warning}>{error}</Text>}<Button busy={busy} onPress={save}>{draft.published?'게시 확인 후 저장':'게시 대기로 저장'}</Button>
  </View></>;
}
